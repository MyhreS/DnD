export function formatted(notes:string) {
  return /^(?:Read aloud|GM note|Scene|Lore note|Handout|P-option|NPC (?:speak|answer|knows) [^:]+|Dialogue|Option):|\[(?:mark|red|blue|green|gold|purple|small|large)\]|\*\*|^#{1,4}\s+\S|^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*\|.*---/m.test(notes);
}
