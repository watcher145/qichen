import { lib } from "noname";
import dynamicTranslates from "./translate/dynamicTranslate.js";

/**
 * 扩展加载时注册武将名前缀着色（与原先 extension.js 内联 precontent 一致）
 */
export function precontent() {
	lib.namePrefix.set("狂", { color: "#e53935" });
	lib.namePrefix.set("贰", { color: "#43a047" });
	lib.namePrefix.set("庸", { color: "#c8cdd1" });
	lib.namePrefix.set("佞", { color: "#1e88e5" });
	lib.dynamicTranslate ??= {};
	for (const key of Object.keys(dynamicTranslates)) {
		if (!lib.dynamicTranslate[key]) {
			lib.dynamicTranslate[key] = dynamicTranslates[key];
		}
	}
}
