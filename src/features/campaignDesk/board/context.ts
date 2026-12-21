import { createContext, useContext } from "react";
import type { Tile } from "./Board";

export type Manager = { popOut:()=>void; blocked:boolean; popped:boolean; open:(tile?:Tile)=>void; count:number; attach:(host:HTMLElement|null)=>void };
export const BoardContext = createContext<Manager | null>(null);

/** For the DM screen's mount (BoardFrame) and the Controls toggle's count. */
export function useBoard() { return useContext(BoardContext); }
