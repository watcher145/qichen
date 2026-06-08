import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = __dirname;
const p = path.join(root, "extension.js");
const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);

const charLines = lines.slice(16, 116).join("\n");
const charTr = lines.slice(117, 140).join("\n");
const title = lines.slice(142, 153).join("\n");
const intro = lines.slice(155, 166).join("\n");
const card = lines.slice(170, 287).join("\n");
const cardTr = lines.slice(288, 294).join("\n");
const skills = lines.slice(298, 2707).join("\n");
const skTr = lines.slice(2709, 2756).join("\n");

for (const d of ["src/character", "src/card", "src/skill", "src/translate", "image/character", "audio/die"]) {
	fs.mkdirSync(path.join(root, d), { recursive: true });
}

const hdr = 'import { lib, game, ui, get, ai, _status } from "noname";\n';

fs.writeFileSync(path.join(root, "src/character/data.js"), hdr + "export const characterData = {\n" + charLines + "\n};\n");
fs.writeFileSync(path.join(root, "src/character/translate.js"), "export const characterTranslate = {\n" + charTr + "\n};\n");
fs.writeFileSync(path.join(root, "src/character/title.js"), "export const characterTitle = {\n" + title + "\n};\n");
fs.writeFileSync(path.join(root, "src/character/intro.js"), "export const characterIntro = {\n" + intro + "\n};\n");
fs.writeFileSync(path.join(root, "src/card/data.js"), hdr + "export const cardData = {\n" + card + "\n};\n");
fs.writeFileSync(path.join(root, "src/card/translate.js"), "export const cardTranslate = {\n" + cardTr + "\n};\n");
fs.writeFileSync(path.join(root, "src/skill/skills.js"), hdr + "export const skills = {\n" + skills + "\n};\n");
fs.writeFileSync(path.join(root, "src/translate/skill.js"), "export const skillTranslate = {\n" + skTr + "\n};\n");

console.log("split ok");
