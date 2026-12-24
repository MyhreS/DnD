export function formatted(notes:string) {
  return /^(?:Read aloud|GM note|Scene|Dialogue|Option):|\[(?:mark|red|blue|green|gold|purple|small|large)\]|\*\*|^#{1,4}\s+\S|^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*\|.*---/m.test(notes);
}
