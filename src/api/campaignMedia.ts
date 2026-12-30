import { getAuth } from "firebase/auth";
import {
  collection, deleteDoc, doc, getDocFromServer, getFirestore, onSnapshot, serverTimestamp, setDoc, updateDoc,
} from "firebase/firestore";
import {
  connectStorageEmulator, deleteObject, getBlob, getStorage, ref, uploadBytesResumable,
  type FirebaseStorage, type StorageReference,
} from "firebase/storage";
import type { CampaignMedia, CampaignScope } from "@/features/campaignDesk/types";
import {
  checkMediaHeader, fileTitle, MediaError, mediaKind, mediaTitle,
} from "@/features/campaignDesk/media/lib/mediaFiles";
import { hasSoundtrack } from "@/lib/audio/videoSound";

type Listener = (items: CampaignMedia[]) => void;
type PreviewFile = { media: CampaignMedia; blob: Blob };
type PreviewLibrary = { files: Map<string, PreviewFile>; listeners: Set<Listener> };

// Synthetic campaigns survive chapter changes in this tab only. They never
// initialize Firebase, persist a file, or share a bucket with signed-in users.
const previews = new Map<string, PreviewLibrary>();
const generatedId = /^[a-zA-Z0-9]{20}$/;

function previewLibrary({ uid, worldId }: CampaignScope) {
  const key = JSON.stringify([uid, worldId]);
  let library = previews.get(key);
  if (!library) {
    library = { files: new Map(), listeners: new Set() };
    previews.set(key, library);
  }
  return library;
}

function newestFirst(a: CampaignMedia, b: CampaignMedia) {
  return b.createdAt - a.createdAt || a.title.localeCompare(b.title);
}

function previewItems(library: PreviewLibrary) {
  return Array.from(library.files.values(), entry => entry.media).sort(newestFirst);
}

function notify(library: PreviewLibrary) {
  library.listeners.forEach(listener => listener(previewItems(library)));
}

function previewFile(scope: CampaignScope, id: string) {
  const file = previewLibrary(scope).files.get(id);
  if (!file) throw new MediaError("This file is no longer in the campaign.");
  return file;
}

// The app has already initialized Auth and Firestore (including their
// emulators) before a DM can open a campaign. Resolve them only for live reads
// and writes. Never take a path or a bucket name from document data.
function signedInApp({ uid, worldId, preview }: CampaignScope) {
  const auth = getAuth();
  if (preview || auth.currentUser?.uid !== uid) throw new MediaError("Sign in as this campaign’s DM.");
  if (!uid || uid.includes("/") || uid === "." || uid === ".." || !generatedId.test(worldId)) {
    throw new MediaError("Open a saved campaign to manage media.");
  }
  return auth.app;
}

function libraryRef(scope: CampaignScope) {
  return collection(getFirestore(signedInApp(scope)), "users", scope.uid, "worlds", scope.worldId, "media");
}

function documentRef(scope: CampaignScope, id: string) {
  if (!generatedId.test(id)) throw new MediaError("Invalid file reference.");
  return doc(libraryRef(scope), id);
}

let storage: FirebaseStorage | undefined;

function objectRef(scope: CampaignScope, id: string) {
  const item = documentRef(scope, id);
  if (!storage) {
    const instance = getStorage(item.firestore.app);
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === "1") {
      connectStorageEmulator(instance, "127.0.0.1", 9199);
    }
    storage = instance;
  }
  return ref(storage, item.path);
}

export function subscribeCampaignMedia(scope: CampaignScope, next: Listener, fail: (error: unknown) => void) {
  if (scope.preview) {
    const library = previewLibrary(scope);
    library.listeners.add(next);
    next(previewItems(library));
    return () => {
      library.listeners.delete(next);
      if (!library.listeners.size && !library.files.size) previews.delete(JSON.stringify([scope.uid, scope.worldId]));
    };
  }
  try {
    return onSnapshot(libraryRef(scope), snapshot => {
      const items: CampaignMedia[] = [];
      for (const document of snapshot.docs) {
        if (!generatedId.test(document.id)) continue;
        const { title, folder, kind, contentType, size, createdAt, sound } = document.data({ serverTimestamps: "estimate" });
        try {
          if (mediaKind(contentType, size) !== kind || typeof title !== "string") continue;
          items.push({ id: document.id, title: mediaTitle(title), ...(typeof folder === "string" && { folder }),
            kind, contentType, size, createdAt: createdAt.toMillis(),
            ...(kind === "video" && typeof sound === "boolean" && { sound }) });
        } catch {
          // An invalid entry must not prevent access to the rest of the library.
        }
      }
      next(items.sort(newestFirst));
    }, fail);
  } catch (error) {
    fail(error);
    return () => {};
  }
}

async function removeObject(object: StorageReference) {
  try {
    await deleteObject(object);
  } catch (error) {
    // Retrying a deletion whose Firestore step failed is safe.
    if ((error as { code?: string }).code !== "storage/object-not-found") throw error;
  }
}

export async function uploadCampaignMedia(
  scope: CampaignScope, file: File, signal: AbortSignal, progress: (percent: number | null) => void, folder?: string,
) {
  signal.throwIfAborted();
  // Some file pickers only supply an extension. Still check both ends of
  // the file before accepting a PDF or sending any bytes to Storage.
  const contentType = (!file.type || file.type === "application/octet-stream") && /\.pdf$/i.test(file.name)
    ? "application/pdf" : file.type;
  const kind = mediaKind(contentType, file.size);
  await checkMediaHeader(file, contentType);
  // Known before the first showing, so the library can mark a silent film.
  const sound = kind === "video" ? { sound: await hasSoundtrack(file) } : {};
  const fields = { ...(folder ? { folder } : {}), title: fileTitle(file), kind, contentType, size: file.size, ...sound };
  signal.throwIfAborted();
  if (scope.preview) {
    const library = previewLibrary(scope);
    const id = crypto.randomUUID();
    const media = { ...fields, id, createdAt: Date.now() };
    library.files.set(id, { media, blob: file.slice(0, file.size, contentType) });
    notify(library);
    return;
  }

  // Storage rules constrain the owner and IDs. Confirm the saved world on
  // the server, even if Firestore still has an older local snapshot.
  const library = libraryRef(scope);
  const world = library.parent && await getDocFromServer(library.parent);
  signal.throwIfAborted();
  if (!world?.exists()) throw new MediaError("Save this campaign before uploading media.");

  const document = doc(library);
  const object = objectRef(scope, document.id);
  const task = uploadBytesResumable(object, file, { contentType, cacheControl: "private, no-store" });
  const cancel = () => task.cancel();
  signal.addEventListener("abort", cancel);
  const unobserve = task.on("state_changed", state => {
    if (!signal.aborted) progress(Math.floor(100 * state.bytesTransferred / state.totalBytes));
  });
  try {
    await task;
    signal.throwIfAborted();
    // A Firestore write cannot be cancelled. Disable Cancel once committing.
    progress(null);
    await setDoc(document, { ...fields, createdAt: serverTimestamp() });
  } catch (error) {
    // A refused creation didn't write anything. Surface the original reason
    // instead of attempting to delete an object we were not allowed to create.
    const code = (error as { code?: string })?.code;
    if (code === "storage/unauthorized" || code === "storage/unauthenticated" || code === "storage/quota-exceeded") {
      throw error;
    }
    // The final chunk can reach Storage even if the client cancels or loses
    // the acknowledgement. Only roll back this upload's freshly allocated ID.
    try {
      await removeObject(object);
    } catch {
      throw new MediaError("Couldn’t confirm upload cleanup. Check your connection and sign-in.");
    }
    throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
    unobserve();
  }
}

export async function loadCampaignMedia(scope: CampaignScope, media: CampaignMedia): Promise<Blob> {
  if (mediaKind(media.contentType, media.size) !== media.kind) throw new MediaError("Unsupported media type.");
  const blob = scope.preview
    ? previewFile(scope, media.id).blob
    : await getBlob(objectRef(media.artworkWorld ? { ...scope, worldId: media.artworkWorld } : scope, media.id), media.size + 1);
  if (blob.size !== media.size) throw new MediaError("The file is incomplete. Upload it again.");
  await checkMediaHeader(blob, media.contentType);
  if (!scope.preview) signedInApp(scope);
  // The SDK's bounded getBlob uses slice(), which can clear the MIME type.
  return blob.slice(0, blob.size, media.contentType);
}

/** Remember whether an older video has sound, found when it is first shown. */
export async function noteMediaSound(scope: CampaignScope, id: string, sound: boolean) {
  if (scope.preview) {
    const library = previewLibrary(scope);
    const entry = library.files.get(id);
    if (!entry || entry.media.kind !== "video" || entry.media.sound === sound) return;
    entry.media = { ...entry.media, sound };
    notify(library);
    return;
  }
  await updateDoc(documentRef(scope, id), { sound });
}

export async function renameCampaignMedia(scope: CampaignScope, id: string, value: string, group?: string) {
  const title = mediaTitle(value);
  if (group && group.trim().length > 60) throw new MediaError("Use up to 60 characters for a folder name.");
  const fields = group === undefined ? { title } : { title, folder: group.trim() };
  if (scope.preview) {
    const file = previewFile(scope, id);
    file.media = { ...file.media, ...fields };
    notify(previewLibrary(scope));
    return;
  }
  await updateDoc(documentRef(scope, id), fields);
}

export async function deleteCampaignMedia(scope: CampaignScope, id: string) {
  if (scope.preview) {
    const library = previewLibrary(scope);
    library.files.delete(id);
    notify(library);
    return;
  }
  // Leave the entry available for retry until the actual file is gone.
  await removeObject(objectRef(scope, id));
  await deleteDoc(documentRef(scope, id));
}
