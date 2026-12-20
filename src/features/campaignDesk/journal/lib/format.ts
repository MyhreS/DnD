export function formatted(notes:string) {
  return /^#{1,4}\s+\S|^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*\|.*---/m.test(notes);
}
