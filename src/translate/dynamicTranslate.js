import { lib } from "noname";

const DEFAULT_NUMS = [1, 1, 1, 2];

/** @param {import("noname").Player | null | undefined} player */
export function getLeiluNums(player) {
    const raw = player?.storage?.leilu_nums;
    if (!Array.isArray(raw) || raw.length < 3) {
        return DEFAULT_NUMS.slice();
    }
    const n = raw.slice(0, 4);
    while (n.length < 4) {
        n.push(2);
    }
    return n.map((x, i) => (typeof x === "number" && !Number.isNaN(x) ? x : DEFAULT_NUMS[i]));
}

/** 标记用短说明 */
export function getLeiluMarkIntro(_storage, player) {
    const [a, b, c, d] = getLeiluNums(player);
    return `回合内出牌无限制：<b>${d}</b> 次<br>阈值：同一牌名使用次数[${a}] / 目标数[${b}] / 距离[${c}]`;
}

/**
 * 与隅泣一致：局内技能说明用带 class 的 span 高亮当前数值
 * @param {import("noname").Player | null | undefined} player
 */
export function getLeiluSkillInfoHtml(player) {
    const [n0, n1, n2, n3] = getLeiluNums(player);
    return (
        "<b>锁定技</b>，你的回合内，前<span class=yellowtext>" +
        n3 +
        "</span>次使用牌在选择目标时无次数、无距离和目标数限制；当你使用基本牌或普通锦囊牌指定目标后，若本回合你使用此牌名的次数大于<span class=thundertext>" +
        n0 +
        "</span>/目标大于<span class=firetext>" +
        n1 +
        "</span>/目标中含有你与其之间的距离大于<span class=greentext>" +
        n2 +
        "</span>的角色，你失去1点体力；每当你失去1点体力后，令“<b>累禄</b>”中X个带[]的数值+1（X为你已损失的体力值）。"
    );
}

/** @param {import("noname").Player | null | undefined} player */
export function getLifuThreshold(player) {
    const n = player?.storage?.lifu_count;
    return (typeof n === "number" && !Number.isNaN(n) ? n : 0) + 2;
}

/** 标记用短说明 */
export function getLifuMarkIntro(_storage, player) {
    if (!player) {
        return "本轮门槛 X = 发动次数 + 2";
    }
    const x = getLifuThreshold(player);
    const used = player.hasSkill?.("lifu_used", null, null, false);
    const n = typeof player.storage?.lifu_count === "number" ? player.storage.lifu_count : 0;
    return `本轮已发动<b>${n}</b>次 · 当前 X=<b>${x}</b><br>${used ? "本回合：已发动" : "本回合：可发动"}`;
}

/**
 * 局内技能说明（动态 X、发动状态）
 * @param {import("noname").Player | null | undefined} player
 */
export function getLifuSkillInfoHtml(player) {
    if (!player) {
        return lib.translate["lifu_info"] || "";
    }
    const x = lib.skill?.lifu?.getThreshold?.(player) ?? getLifuThreshold(player);
    const n = typeof player.storage?.lifu_count === "number" ? player.storage.lifu_count : 0;
    const used = player.hasSkill?.("lifu_used", null, null, false);
    const usedLine = used
        ? '<span class="firetext">本回合已发动过，至回合开始不可再发动。</span>'
        : '<span class="greentext">本回合仍可发动。</span>';
    return (
        "每回合限一次，当一名不同势力角色本回合获得牌数大于其体力值或第<span class=thundertext>" +
        x +
        "</span>次造成伤害/回复体力/获得牌后，你可以变更势力与其相同（<span class=yellowtext>X</span>为本轮此技能发动次数+2，当前为第<span class=thundertext>" +
        x +
        "</span>次门槛；本轮已成功发动 <span class=yellowtext>" +
        n +
        "</span> 次）。" +
        usedLine
    );
}

const dynamicTranslates = {
    /**
     * @param {import("noname").Player} player
     * @param {string} _skill
     */
    leilu(player, _skill) {
        if (!player) {
            return lib.translate["leilu_info"] || getLeiluSkillInfoHtml(null);
        }
        return getLeiluSkillInfoHtml(player);
    },
    /**
     * @param {import("noname").Player} player
     * @param {string} _skill
     */
    lifu(player, _skill) {
        if (!player) {
            return lib.translate["lifu_info"] || getLifuSkillInfoHtml(null);
        }
        return getLifuSkillInfoHtml(player);
    },
};

export default dynamicTranslates;
