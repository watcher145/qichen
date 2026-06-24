import { lib, game, ui, get, ai, _status } from "noname";
import { getLeiluMarkIntro } from "../translate/dynamicTranslate.js";

function jizao_markShown(player, cards) {
	game.log(player, "【嫉躁-记录展示 前】", "待记入:", cards?.map(c => c.cardid) ?? "无", "已有:", player.storage.jizao_shown?.slice() ?? []);
	player.storage.jizao_shown ??= [];
	for (const card of cards ?? []) {
		if (card?.cardid != null && !player.storage.jizao_shown.includes(card.cardid)) {
			player.storage.jizao_shown.push(card.cardid);
		}
	}
	game.log(player, "【嫉躁-记录展示 后】", "jizao_shown:", player.storage.jizao_shown.slice());
}


function jizao_wasShown(player, card) {
	return card?.cardid != null && player.storage.jizao_shown?.includes(card.cardid);
}

function jizao_getDiscarded(event) {
	if (typeof event.getd === "function") {
		const result = event.getd() ?? [];
		game.log("【嫉躁-取弃牌 getd分支】", "事件:", event.name, "结果:", result.map(c => c.cardid));
		return result;
	}
	const result = (event.cards ?? []).filter(c => get.position(c, true) === "d");
	game.log("【嫉躁-取弃牌 cards分支】", "事件:", event.name, "event.cards长度:", event.cards?.length ?? 0, "在弃牌堆:", result.map(c => c.cardid));
	return result;
}

function fuyi_zoneCount(target) {
	return target.countCards("h") + target.countCards("e") + target.countCards("j");
}


function danshi_isCard(card, player) {
	if (!card) return false;
	if (get.type(card, null, false) === "basic") return true;
	return get.type(card, null, false) === "trick" && get.type2(card, player) === "trick";
}

function danshi_limit(player) {
	return Math.max(0, player.getDamagedHp?.() ?? player.maxHp - player.hp);
}

function danshi_used(player) {
	return player.storage.danshi_used_count || 0;
}

function danshi_canIgnoreCount(trigger) {
	return trigger.addCount !== false;
}

function danshi_canAddTarget(card, player, target, targets) {
	if (!target?.isIn() || targets.includes(target)) return false;
	if (["jiu", "tao", "wuzhong"].includes(card?.name)) return true;
	return lib.filter.targetEnabled2(card, player, target);
}

function danshi_extraTargets(trigger, player) {
	const targets = trigger.targets || [];
	return game.filterPlayer((target) => danshi_canAddTarget(trigger.card, player, target, targets));
}

function danshi_options(trigger, player) {
	const list = [];
	if (danshi_canIgnoreCount(trigger)) list.push("不计入次数");
	if (danshi_extraTargets(trigger, player).length) list.push("额外指定目标");
	return list;
}

function danshi_record(player) {
	player.storage.danshi_used_count = danshi_used(player) + 1;
	player.addTempSkill("danshi_used", "phaseAfter");
	player.markSkill("danshi_used");
}

function danshi_ignoreCount(trigger, player) {
	if (trigger.addCount === false) return;
	trigger.addCount = false;
	const stat = player.getStat().card;
	const name = trigger.card?.name;
	if (name && typeof stat[name] == "number") {
		stat[name]--;
	}
	game.log(trigger.card, "不计入次数");
}

export const skills = {
            qiongniao: {
                locked: false,
                mark: true,
                marktext: "鸟",
                intro: {
                    content(storage, player) {
                        const suits = player.storage.qiongniao || [];
                        return "已记录花色：" + (suits.length ? suits.map(suit => get.translation(suit)).join("、") : "（无）");
                    },
                },
                init(player) {
                    if (!Array.isArray(player.storage.qiongniao)) {
                        player.storage.qiongniao = [];
                    }
                },
                getNeutralizeInfo(event, name) {
                    let card, user, responder;
                    if (name == "shaMiss") {
                        if (event.type != "card") return null;
                        card = event.cards?.[0] || event.card;
                        user = event.player;
                        responder = event.target;
                    } else {
                        if (event.type != "card") return null;
                        const evt = event._neutralize_event;
                        if (!evt || evt.type != "card") return null;
                        card = evt.card || evt.cards?.[0] || event.cards?.[0] || event.card;
                        user = event.player;
                        responder = evt.player;
                    }
                    const suit = get.suit(card, false);
                    if (!lib.suit.includes(suit)) return null;
                    return { card, suit, user, responder };
                },
                group: ["qiongniao_cancelled","qiongniao_neutralize"],
                subSkill: {
                    cancelled: {
                        trigger: {
                            global: ["eventNeutralized","shaMiss"],
                        },
                        forced: true,
                        filter(event, player, name) {
                            const info = lib.skill.qiongniao.getNeutralizeInfo(event, name);
                            return info && info.user == player && info.responder != player;
                        },
                        async content(event, trigger, player) {
                            const info = lib.skill.qiongniao.getNeutralizeInfo(trigger, event.triggername);
                            if (!info) return;
                            const { suit } = info;
                            if (!player.storage.qiongniao.includes(suit)) {
                                player.storage.qiongniao.push(suit);
                                player.markSkill("qiongniao");
                            } else {
                                await player.draw();
                            }
                        },
                        "skill_id": "qiongniao_cancelled",
                        sub: true,
                        sourceSkill: "qiongniao",
                        "_priority": 0,
                    },
                    neutralize: {
                        trigger: {
                            global: ["eventNeutralized","shaMiss"],
                        },
                        forced: true,
                        filter(event, player, name) {
                            const info = lib.skill.qiongniao.getNeutralizeInfo(event, name);
                            return info && info.user != player && info.responder == player;
                        },
                        async content(event, trigger, player) {
                            const info = lib.skill.qiongniao.getNeutralizeInfo(trigger, event.triggername);
                            if (!info) return;
                            const { suit } = info;
                            if (player.storage.qiongniao.includes(suit)) {
                                player.storage.qiongniao.remove(suit);
                                player[player.storage.qiongniao.length ? "markSkill" : "unmarkSkill"]("qiongniao");
                            } else if (player.countDiscardableCards(player, "he") > 0) {
                                await player.chooseToDiscard(true, "he");
                            }
                        },
                        "skill_id": "qiongniao_neutralize",
                        sub: true,
                        sourceSkill: "qiongniao",
                        "_priority": 0,
                    },
                },
                "skill_id": "qiongniao",
                "_priority": 0,
            },
            cifu: {
                locked: true,
                mark: true,
                marktext: "赋",
                intro: {
                    content(storage, player) {
                        return [
                            `出杀次数：${player.getHistory("useCard").length}`,
                            `摸牌基数：${lib.skill.cifu.getMissingSuits(player).length}`,
                            `手牌上限：${lib.skill.cifu.getGainCount(player)}`,
                        ].join("<br>");
                    },
                },
                init(player) {
                    if (!Array.isArray(player.storage.cifu_turn_discards)) {
                        player.storage.cifu_turn_discards = [];
                    }
                    if (!Array.isArray(player.storage.cifu_round_used)) {
                        player.storage.cifu_round_used = [];
                    }
                },
                /** 与实体绑定的 id（含从弃牌堆使用时可能更换的 cardid） */
                cifuCardIds(card) {
                    const ids = [];
                    const seen = new Set();
                    for (const id of [card._cardid, card.cardid]) {
                        if (id != null && id !== false && id !== -1 && !seen.has(id)) {
                            seen.add(id);
                            ids.push(id);
                        }
                    }
                    return ids;
                },
                cardUsedThisRoundByCifu(player, card) {
                    const used = player.storage.cifu_round_used || [];
                    return lib.skill.cifu.cifuCardIds(card).some(id => used.includes(id));
                },
                markRoundUsed(player, card) {
                    if (!Array.isArray(player.storage.cifu_round_used)) {
                        player.storage.cifu_round_used = [];
                    }
                    for (const id of lib.skill.cifu.cifuCardIds(card)) {
                        player.storage.cifu_round_used.add(id);
                    }
                },
                getTurnDiscardCards(player) {
                    const cards = player.storage.cifu_turn_discards || [];
                    return cards.filter(card => get.position(card, true) == "d");
                },
                getAvailableTurnDiscardCards(player) {
                    return lib.skill.cifu.getTurnDiscardCards(player).filter(card => !lib.skill.cifu.cardUsedThisRoundByCifu(player, card));
                },
                getMissingSuits(player) {
                    const cards = lib.skill.cifu.getTurnDiscardCards(player);
                    return lib.suit.filter(suit => !cards.some(card => get.suit(card, false) == suit));
                },
                getGainCount(player) {
                    return player.getHistory("gain").length + player.getHistory("useCard", evt => get.type(evt.card, null, false) == "equip").length;
                },
                group: ["cifu_draw","cifu_record","cifu_reset","cifu_end"],
                mod: {
                    cardUsable(card, player) {
                        if (card.name == "sha") {
                            return player.getHistory("useCard").length;
                        }
                    },
                    maxHandcardBase(player) {
                        return lib.skill.cifu.getGainCount(player);
                    },
                },
                subSkill: {
                    draw: {
                        trigger: {
                            player: "phaseDrawBegin2",
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            trigger.num = lib.skill.cifu.getMissingSuits(player).length;
                        },
                        "skill_id": "cifu_draw",
                        sub: true,
                        sourceSkill: "cifu",
                        "_priority": 0,
                    },
                    record: {
                        trigger: {
                            global: ["loseAfter","loseAsyncAfter","cardsDiscardAfter"],
                        },
                        forced: true,
                        popup: false,
                        filter(event) {
                            if (!_status.currentPhase) {
                                return false;
                            }
                            if (event.name == "cardsDiscard") {
                                return event.getParent().name == "orderingDiscard" && event.cards.filterInD("d").length > 0;
                            }
                            return event.position == ui.discardPile && event.cards?.filterInD("d").length > 0;
                        },
                        content(event, trigger, player) {
                            const cards = trigger.name == "cardsDiscard" ? trigger.cards.filterInD("d") : trigger.cards.filterInD("d");
                            player.storage.cifu_turn_discards.addArray(cards);
                            player.markSkill("cifu");
                        },
                        "skill_id": "cifu_record",
                        sub: true,
                        sourceSkill: "cifu",
                        "_priority": 0,
                    },
                    reset: {
                        trigger: {
                            global: ["phaseBegin","roundStart"],
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            if (event.triggername == "phaseBegin") {
                                player.storage.cifu_turn_discards = [];
                            } else if (event.triggername == "roundStart") {
                                player.storage.cifu_round_used = [];
                            }
                            player.markSkill("cifu");
                        },
                        "skill_id": "cifu_reset",
                        sub: true,
                        sourceSkill: "cifu",
                        "_priority": 0,
                    },
                    end: {
                        trigger: {
                            global: "phaseJieshuBegin",
                        },
                        forced: true,
                        async content(event, trigger, player) {
                            const checks = [
                                () => player.getHistory("useCard").length == 0,
                                () => lib.skill.cifu.getMissingSuits(player).length == 0,
                                () => lib.skill.cifu.getGainCount(player) == 0,
                            ];
                            for (const check of checks) {
                                if (!check()) continue;
                                const cards = lib.skill.cifu.getAvailableTurnDiscardCards(player);
                                if (!cards.length) return;
                                const result = await player.chooseCardButton("刺赋：选择一张本回合弃牌堆的牌", cards, true).set("ai", button => {
                                    const card = button.link;
                                    if (get.position(card, true) != "d") return 0;
                                    if (player.hasUseTarget(card, true, false)) {
                                        return player.getUseValue(card) + 2;
                                    }
                                    return get.value(card, player);
                                }).forResult();
                                if (!result.bool || !result.links?.length) return;
                                const card = result.links[0];
                                if (get.position(card, true) != "d") continue;
                                if (player.hasUseTarget(card, true, false)) {
                                    const result2 = await player.chooseControl("使用此牌", "获得此牌").set("prompt", `刺赋：选择对${get.translation(card)}执行的操作`).set("ai", () => {
                                        return get.player().getUseValue(card) > get.value(card, get.player()) ? "使用此牌" : "获得此牌";
                                    }).forResult();
                                    if (result2.control == "使用此牌") {
                                        const result3 = await player.chooseUseTarget(card, true, false).forResult();
                                        if (result3.bool) {
                                            lib.skill.cifu.markRoundUsed(player, card);
                                            player.markSkill("cifu");
                                        }
                                    } else {
                                        await player.gain(card, "gain2");
                                        lib.skill.cifu.markRoundUsed(player, card);
                                        player.markSkill("cifu");
                                    }
                                } else {
                                    await player.gain(card, "gain2");
                                    lib.skill.cifu.markRoundUsed(player, card);
                                    player.markSkill("cifu");
                                }
                            }
                        },
                        "skill_id": "cifu_end",
                        sub: true,
                        sourceSkill: "cifu",
                        "_priority": 0,
                    },
                },
                "skill_id": "cifu",
                "_priority": 0,
            },
            shezong: {
                trigger: {
                    player: "useCardAfter",
                },
                direct: true,
                filter(event, player) {
                    return player.hp > 0;
                },
                async content(event, trigger, player) {
                    const result0 = await player.chooseBool(get.prompt("shezong"), `是否摸${get.cnNumber(player.hp)}张牌并执行后续拼点流程？`).set("ai", () => true).forResult();
                    if (!result0.bool) return;
                    player.logSkill("shezong");
                    await player.draw(player.hp);
                    const targets = game.filterPlayer(current => current != player && player.canCompare(current));
                    if (!targets.length) return;
                    const targetResult = await player.chooseTarget(get.prompt("shezong"), "与一名其他角色拼点，若你没赢/赢，本回合你无法使用与你的拼点牌相同的花色牌/点数牌", true, (card, player, target) => {
                        return target != player && player.canCompare(target);
                    }).set("ai", target => {
                        const player = get.player();
                        return -get.attitude(player, target);
                    }).forResult();
                    const target = targetResult.targets[0];
                    const result = await player.chooseToCompare(target).forResult();
                    if (!Array.isArray(player.storage.shezong_ban_suit)) {
                        player.storage.shezong_ban_suit = [];
                    }
                    if (!Array.isArray(player.storage.shezong_ban_number)) {
                        player.storage.shezong_ban_number = [];
                    }
                    if (!result.bool) {
                        const suit = get.suit(result.player, false);
                        if (lib.suit.includes(suit)) {
                            player.storage.shezong_ban_suit.add(suit);
                        }
                    } else {
                        const number = get.number(result.player, false);
                        if (typeof number == "number") {
                            player.storage.shezong_ban_number.add(number);
                        }
                    }
                    if (player.storage.shezong_ban_suit.length || player.storage.shezong_ban_number.length) {
                        player.addTempSkill("shezong_ban", "phaseAfter");
                        player.markSkill("shezong_ban");
                    }
                },
                subSkill: {
                    ban: {
                        charlotte: true,
                        mark: true,
                        marktext: "奢",
                        intro: {
                            content(storage, player) {
                                const suits = player.storage.shezong_ban_suit || [];
                                const numbers = player.storage.shezong_ban_number || [];
                                return [
                                    "本回合不能使用花色：" + (suits.length ? suits.map(suit => get.translation(suit)).join("、") : "（无）"),
                                    "本回合不能使用点数：" + (numbers.length ? numbers.map(number => get.strNumber(number)).join("、") : "（无）"),
                                ].join("<br>");
                            },
                        },
                        onremove(player) {
                            delete player.storage.shezong_ban_suit;
                            delete player.storage.shezong_ban_number;
                        },
                        mod: {
                            cardEnabled(card, player) {
                                const suits = player.storage.shezong_ban_suit || [];
                                const numbers = player.storage.shezong_ban_number || [];
                                const suit = get.suit(card, player);
                                const number = get.number(card, player);
                                if (suits.includes(suit) || numbers.includes(number)) {
                                    return false;
                                }
                            },
                            cardSavable(card, player) {
                                const suits = player.storage.shezong_ban_suit || [];
                                const numbers = player.storage.shezong_ban_number || [];
                                const suit = get.suit(card, player);
                                const number = get.number(card, player);
                                if (suits.includes(suit) || numbers.includes(number)) {
                                    return false;
                                }
                            },
                            cardRespondable(card, player) {
                                const suits = player.storage.shezong_ban_suit || [];
                                const numbers = player.storage.shezong_ban_number || [];
                                const suit = get.suit(card, player);
                                const number = get.number(card, player);
                                if (suits.includes(suit) || numbers.includes(number)) {
                                    return false;
                                }
                            },
                            cardUsable(card, player) {
                                const suits = player.storage.shezong_ban_suit || [];
                                const numbers = player.storage.shezong_ban_number || [];
                                const suit = get.suit(card, player);
                                const number = get.number(card, player);
                                if (suits.includes(suit) || numbers.includes(number)) {
                                    return false;
                                }
                            },
                        },
                        "skill_id": "shezong_ban",
                        sub: true,
                        sourceSkill: "shezong",
                        "_priority": 0,
                    },
                },
                "skill_id": "shezong",
                "_priority": 0,
            },
            yihuo: {
                enable: "phaseUse",
                filter(event, player) {
                    return !player.countCards("h", card => {
                        return get.is.damageCard(card) && (player.hasUseTarget(card, true, true) || (get.info(card).notarget && lib.filter.cardEnabled(card, player, event)));
                    }) && game.hasPlayer(current => current != player && current.countCards("h") > 0);
                },
                filterTarget(card, player, target) {
                    return target != player && target.countCards("h") > 0;
                },
                selectTarget: 1,
                async content(event, trigger, player) {
                    const target = event.targets[0];
                    const cards = target.getCards("h");
                    await target.showCards(cards, `${get.translation(player)}对${get.translation(target)}发动了【疑祸】`);
                    const suits = cards.map(card => get.suit(card, false)).filter(suit => lib.suit.includes(suit)).unique();
                    const canDiscardAll = suits.every(suit => player.countDiscardableCards(player, "he", card => get.suit(card, player) == suit) > 0);
                    if (!suits.length || !canDiscardAll) {
                        await player.loseHp();
                        player.tempBanSkill("yihuo");
                        return;
                    }
                    const result = await player.chooseToDiscard(suits.length, "he", true).set("prompt", "疑祸：弃置展示牌含有花色的各一张牌").set("complexCard", true).set("suits", suits).set("filterCard", function(card, player) {
                        const suits = _status.event.suits;
                        if (!suits.includes(get.suit(card, player))) {
                            return false;
                        }
                        return !ui.selected.cards.some(cardx => get.suit(cardx, player) == get.suit(card, player));
                    }).set("ai", card => 6 - get.value(card)).forResult();
                    if (result.bool) {
                        await target.damage(player);
                    } else {
                        await player.loseHp();
                        player.tempBanSkill("yihuo");
                    }
                },
                ai: {
                    order: 8,
                    result: {
                        target(player, target) {
                            return get.damageEffect(target, player, player);
                        },
                    },
                },
                "skill_id": "yihuo",
                "_priority": 0,
            },
            kuangyan: {
                enable: "phaseUse",
                usable: 1,
                zhuanhuanji: true,
                mark: true,
                marktext: "☯",
                intro: {
                    content(storage) {
                        if (storage) {
                            return "转换技。出牌阶段限一次，阴：你摸一张牌，重复此流程至手牌有三种类型。本回合你以此法摸的牌无距离和次数限制。";
                        }
                        return "转换技。出牌阶段限一次，阳：你展示一种类型的手牌，弃置其余类型的手牌，然后摸等同于展示牌数的牌。本回合你以此法摸的牌无距离和次数限制。";
                    },
                },
                init(player) {
                    if (!Array.isArray(player.storage.kuangyan_effect)) {
                        player.storage.kuangyan_effect = [];
                    }
                },
                getTypeList(player) {
                    return player.getCards("h").map(card => get.type2(card, player)).filter(type => ["basic","trick","equip"].includes(type)).unique();
                },
                getTypeText(type) {
                    const map = {
                        basic: "基本牌",
                        trick: "锦囊牌",
                        equip: "装备牌",
                    };
                    return map[type] || get.translation(type);
                },
                canActivate(player) {
                    return player.storage.kuangyan || lib.skill.kuangyan.getTypeList(player).length > 0;
                },
                recordDrawnCards(player, cards) {
                    const ids = cards.map(card => card.cardid).filter(Boolean);
                    if (!ids.length) {
                        return;
                    }
                    if (!Array.isArray(player.storage.kuangyan_effect)) {
                        player.storage.kuangyan_effect = [];
                    }
                    player.storage.kuangyan_effect.addArray(ids);
                    player.addTempSkill("kuangyan_effect", "phaseAfter");
                },
                async activate(player) {
                    const skill = "kuangyan";
                    if (player.storage[skill]) {
                        while (lib.skill.kuangyan.getTypeList(player).length < 3) {
                            const result = await player.draw().forResult();
                            const cards = result.cards || [];
                            if (!cards.length) {
                                break;
                            }
                            lib.skill.kuangyan.recordDrawnCards(player, cards);
                        }
                    } else {
                        const types = lib.skill.kuangyan.getTypeList(player);
                        if (!types.length) {
                            return false;
                        }
                        let type = types[0];
                        if (types.length > 1) {
                            const result = await player.chooseButton(["狂言：选择要展示的类型", [types.map(item => [item, lib.skill.kuangyan.getTypeText(item)]), "textbutton"]], true).set("ai", button => {
                                return player.countCards("h", card => get.type2(card, player) == button.link);
                            }).forResult();
                            if (!result.bool || !result.links?.length) {
                                return false;
                            }
                            type = result.links[0];
                        }
                        const showCards = player.getCards("h", card => get.type2(card, player) == type);
                        const discardCards = player.getCards("h", card => get.type2(card, player) != type);
                        if (!showCards.length) {
                            return false;
                        }
                        await player.showCards(showCards, `${get.translation(player)}发动了【狂言】`);
                        if (discardCards.length) {
                            await player.discard(discardCards);
                        }
                        const result = await player.draw(showCards.length).forResult();
                        lib.skill.kuangyan.recordDrawnCards(player, result.cards || []);
                    }
                    player.changeZhuanhuanji(skill);
                    return true;
                },
                filter(event, player) {
                    return lib.skill.kuangyan.canActivate(player);
                },
                async content(event, trigger, player) {
                    await lib.skill.kuangyan.activate(player);
                },
                ai: {
                    order: 8,
                    result: {
                        player(player) {
                            if (player.storage.kuangyan) {
                                return 1;
                            }
                            const types = lib.skill.kuangyan.getTypeList(player);
                            if (!types.length) {
                                return 0;
                            }
                            const max = Math.max(...types.map(type => player.countCards("h", card => get.type2(card, player) == type)));
                            return max > 1 ? 1 : 0;
                        },
                    },
                },
                subSkill: {
                    effect: {
                        charlotte: true,
                        onremove(player) {
                            player.storage.kuangyan_effect = [];
                        },
                        mod: {
                            targetInRange(card, player) {
                                const ids = player.storage.kuangyan_effect || [];
                                if (ids.includes(card.cardid)) {
                                    return true;
                                }
                            },
                            cardUsable(card, player) {
                                const ids = player.storage.kuangyan_effect || [];
                                if (ids.includes(card.cardid)) {
                                    return Infinity;
                                }
                            },
                        },
                        "skill_id": "kuangyan_effect",
                        sub: true,
                        sourceSkill: "kuangyan",
                        "_priority": 0,
                    },
                },
                "skill_id": "kuangyan",
                "_priority": 0,
            },
            "k_jugong": {
                isTargetCard(card) {
                    return card && (card.name == "sha" || get.type(card, null, false) == "trick");
                },
                needForceTarget(card, player) {
                    if (!lib.skill.k_jugong.isTargetCard(card)) {
                        return false;
                    }
                    const target = player.storage.k_jugong_effect;
                    if (!target || !target.isIn()) {
                        return false;
                    }
                    const info = get.info(card);
                    if (!info || info.notarget) {
                        return false;
                    }
                    const range = get.select(info.selectTarget);
                    return range[1] != -1;
                },
                trigger: {
                    global: "damageSource",
                },
                direct: true,
                filter(event, player) {
                    const source = event.source;
                    return source && source != player && source.isIn() && !source.hasSkill("k_jugong_used", null, null, false) && lib.skill.kuangyan.canActivate(player);
                },
                async content(event, trigger, player) {
                    const source = trigger.source;
                    source.addTempSkill("k_jugong_used", "roundStart");
                    const result = await player.chooseBool(get.prompt("k_jugong", source), `发动一次【狂言】，然后令${get.translation(source)}下次使用【杀】或普通锦囊牌时需指定你为目标，且无距离和次数限制`).set("ai", () => {
                        return get.attitude(get.player(), source) < 0;
                    }).forResult();
                    if (!result.bool) {
                        return;
                    }
                    player.logSkill("k_jugong", source);
                    const success = await lib.skill.kuangyan.activate(player);
                    if (!success || !source.isIn()) {
                        return;
                    }
                    source.storage.k_jugong_effect = player;
                    source.addSkill("k_jugong_effect");
                },
                subSkill: {
                    used: {
                        charlotte: true,
                        "skill_id": "k_jugong_used",
                        sub: true,
                        sourceSkill: "k_jugong",
                        "_priority": 0,
                    },
                    effect: {
                        charlotte: true,
                        mark: true,
                        intro: {
                            content(storage) {
                                if (storage && storage.isIn()) {
                                    return `下次使用【杀】或普通锦囊牌需指定${get.translation(storage)}为目标，且无距离和次数限制`;
                                }
                                return "下次使用【杀】或普通锦囊牌无距离和次数限制";
                            },
                        },
                        onremove(player) {
                            delete player.storage.k_jugong_effect;
                        },
                        mod: {
                            targetInRange() {
                                return true;
                            },
                            cardUsable() {
                                return Infinity;
                            },
                            selectTarget(card, player, range) {
                                if (!lib.skill.k_jugong.needForceTarget(card, player)) {
                                    return;
                                }
                                const target = player.storage.k_jugong_effect;
                                const selected = ui.selected.targets || [];
                                if (selected.includes(target)) {
                                    return;
                                }
                                if (range[1] == -1) {
                                    return;
                                }
                                range[0] = Math.max(range[0], Math.min(range[1], selected.length + 1));
                            },
                            playerEnabled(card, player, target) {
                                if (!lib.skill.k_jugong.needForceTarget(card, player)) {
                                    return;
                                }
                                const forcedTarget = player.storage.k_jugong_effect;
                                const selected = ui.selected.targets || [];
                                if (selected.includes(forcedTarget) || target == forcedTarget) {
                                    return;
                                }
                                return false;
                            },
                        },
                        trigger: {
                            player: "useCardAfter",
                        },
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            const target = player.storage.k_jugong_effect;
                            if (!target || !target.isIn()) {
                                return false;
                            }
                            if (!lib.skill.k_jugong.isTargetCard(event.card)) {
                                return false;
                            }
                            return event.targets?.includes(target);
                        },
                        content(event, trigger, player) {
                            player.removeSkill("k_jugong_effect");
                        },
                        "skill_id": "k_jugong_effect",
                        sub: true,
                        sourceSkill: "k_jugong",
                        "_priority": 0,
                    },
                },
                "skill_id": "k_jugong",
                "_priority": 0,
            },
            xiashe: {
                locked: true,
                trigger: {
                    global: ["loseAfter","loseAsyncAfter"],
                },
                forced: true,
                filter(event, player) {
                    if (event.type != "discard" || event.getlx === false) {
                        return false;
                    }
                    return event.getl(player)?.cards2?.filterInD("d")?.length > 0;
                },
                async content(event, trigger, player) {
                    const cards = trigger.getl(player).cards2.filterInD("d");
                    if (!cards.length) {
                        return;
                    }
                    game.log(player, "将", cards, "置于牌堆顶");
                    await game.cardsGotoPile(cards, "insert");
                },
                "skill_id": "xiashe",
                "_priority": 0,
            },
            fanyan: {
                getUsedCards(event) {
                    return (event.cards || []).filter(card => get.position(card, true) == "d");
                },
                getUseEvent(event) {
                    if (event.name != "cardsDiscard") {
                        return null;
                    }
                    const evtx = event.getParent();
                    if (evtx.name != "orderingDiscard") {
                        return null;
                    }
                    const evt = evtx.relatedEvent || evtx.getParent();
                    if (!evt || evt.name != "useCard") {
                        return null;
                    }
                    return evt;
                },
                canPlace(card, player, target) {
                    const type = get.type(card, null, false);
                    if (type == "equip") {
                        return target.canEquip(card, true);
                    }
                    if (type == "delay") {
                        return target.canAddJudge({ name: get.name(card, player), cards: [card] });
                    }
                    return false;
                },
                trigger: {
                    global: "cardsDiscardAfter",
                },
                direct: true,
                filter(event, player) {
                    const evt = lib.skill.fanyan.getUseEvent(event);
                    if (!evt) {
                        return false;
                    }
                    if (evt.player != player) {
                        return false;
                    }
                    const cards = lib.skill.fanyan.getUsedCards(event);
                    return cards.some(card => ["equip", "delay", "basic", "trick"].includes(get.type(card, null, false)));
                },
                async content(event, trigger, player) {
                    let cards = lib.skill.fanyan.getUsedCards(trigger);
                    let placeCards = cards.filter(card => ["equip", "delay"].includes(get.type(card, null, false)) && game.hasPlayer(target => lib.skill.fanyan.canPlace(card, player, target)));
                    let logged = false;
                    while (placeCards.length) {
                        const result = await player.chooseCardButton("犯颜：选择一张装备牌或延时锦囊牌置于场上（点取消结束）", placeCards, false).set("ai", button => {
                            const card = button.link;
                            const targets = game.filterPlayer(target => lib.skill.fanyan.canPlace(card, get.player(), target));
                            if (!targets.length) {
                                return 0;
                            }
                            return Math.max(...targets.map(target => get.effect(target, card, get.player(), get.player())));
                        }).forResult();
                        if (!result.bool || !result.links?.length) {
                            break;
                        }
                        const card = result.links[0];
                        if (get.position(card, true) != "d") {
                            placeCards = placeCards.filter(cardx => get.position(cardx, true) == "d" && game.hasPlayer(target => lib.skill.fanyan.canPlace(cardx, player, target)));
                            continue;
                        }
                        const targetResult = await player.chooseTarget(`犯颜：将${get.translation(card)}置于一名角色的场上`, false, (cardx, playerx, target) => {
                            return lib.skill.fanyan.canPlace(get.event().moveCard, playerx, target);
                        }).set("moveCard", card).set("ai", target => {
                            return get.effect(target, get.event().moveCard, get.player(), get.player());
                        }).forResult();
                        if (!targetResult.bool || !targetResult.targets?.length) {
                            continue;
                        }
                        const target = targetResult.targets[0];
                        if (!logged) {
                            player.logSkill("fanyan");
                            logged = true;
                        }
                        if (get.type(card, null, false) == "equip") {
                            await target.equip(card);
                        } else {
                            await target.addJudge(card);
                        }
                        placeCards = placeCards.filter(cardx => get.position(cardx, true) == "d" && game.hasPlayer(targetx => lib.skill.fanyan.canPlace(cardx, player, targetx)));
                    }
                    cards = lib.skill.fanyan.getUsedCards(trigger);
                    let giveCards = cards.filter(card => ["basic", "trick"].includes(get.type(card, null, false)));
                    while (giveCards.length && game.hasPlayer(target => target != player)) {
                        const result = await player
                            .chooseCardButton("犯颜：选择一张基本牌或普通锦囊牌交给一名其他角色（点取消结束）", giveCards, false)
                            .set("ai", button => {
                                return get.value(button.link, get.player());
                            })
                            .forResult();
                        if (!result.bool || !result.links?.length) {
                            break;
                        }
                        const card = result.links[0];
                        if (get.position(card, true) != "d") {
                            giveCards = giveCards.filter(c => get.position(c, true) == "d" && ["basic", "trick"].includes(get.type(c, null, false)));
                            continue;
                        }
                        const targetResult = await player.chooseTarget(`犯颜：将${get.translation(card)}交给一名其他角色`, false, (cardx, playerx, target) => {
                            return target != playerx;
                        }).set("ai", target => {
                            return get.attitude(get.player(), target);
                        }).forResult();
                        if (!targetResult.bool || !targetResult.targets?.length) {
                            continue;
                        }
                        if (!logged) {
                            player.logSkill("fanyan");
                            logged = true;
                        }
                        await targetResult.targets[0].gain(card, "gain2");
                        break;
                    }
                },
                "skill_id": "fanyan",
                "_priority": 0,
            },
            suijian: {
                init(player) {
                    player.storage.suijian_count = 0;
                    if (!Array.isArray(player.storage.suijian_used)) {
                        player.storage.suijian_used = [];
                    }
                    if (!Array.isArray(player.storage.suijian_targets)) {
                        player.storage.suijian_targets = [];
                    }
                },
                group: ["suijian_reset","suijian_record"],
                getCount(player) {
                    return (player.storage.suijian_count || 0) + 1;
                },
                getCardKey(name, nature) {
                    return nature ? `${name}_${nature}` : name;
                },
                getTargets(event, player) {
                    const phaseDraw = event.getParent("phaseDraw");
                    return game.filterPlayer(target => {
                        if (target == player) {
                            return false;
                        }
                        if (player.getStorage("suijian_targets").includes(target)) {
                            return false;
                        }
                        if (phaseDraw && phaseDraw.player == target) {
                            return false;
                        }
                        return event.getg(target).length > 0;
                    });
                },
                getList(player) {
                    return get.inpileVCardList(info => {
                        const infox = lib.card[info[2]];
                        if (info[0] != "basic" && infox?.type != "trick") {
                            return false;
                        }
                        const key = lib.skill.suijian.getCardKey(info[2], info[3]);
                        if (player.getStorage("suijian_used").includes(key)) {
                            return false;
                        }
                        return player.hasUseTarget({ name: info[2], nature: info[3], isCard: true }, true, false);
                    });
                },
                trigger: {
                    global: ["gainAfter","equipAfter","addJudgeAfter","loseAsyncAfter","addToExpansionAfter"],
                },
                direct: true,
                filter(event, player) {
                    const num = lib.skill.suijian.getCount(player);
                    return lib.skill.suijian.getTargets(event, player).length > 0 && player.countCards("he") >= num && lib.skill.suijian.getList(player).length > 0;
                },
                async content(event, trigger, player) {
                    const num = lib.skill.suijian.getCount(player);
                    const list = lib.skill.suijian.getList(player);
                    const targets = lib.skill.suijian.getTargets(trigger, player);
                    if (!targets.length) {
                        return;
                    }
                    player.storage.suijian_targets.addArray(targets);
                    const result = await player.chooseButton([get.prompt("suijian", targets[0]), `将${get.cnNumber(num)}张牌当一张基本牌或普通锦囊牌使用`, [list, "vcard"]]).set("ai", button => {
                        return get.player().getUseValue({ name: button.link[2], nature: button.link[3], isCard: true });
                    }).forResult();
                    if (!result.bool || !result.links?.length) {
                        return;
                    }
                    const key = lib.skill.suijian.getCardKey(result.links[0][2], result.links[0][3]);
                    const vcard = { name: result.links[0][2], nature: result.links[0][3], isCard: true, storage: { suijian: true, suijian_key: key } };
                    const cardResult = await player.chooseCard(`随谏：将${get.cnNumber(num)}张牌当${get.translation(vcard)}使用`, num, "he", true).set("ai", card => {
                        return 6 - get.value(card);
                    }).forResult();
                    if (!cardResult.bool || !cardResult.cards?.length) {
                        return;
                    }
                    player.logSkill("suijian", targets);
                    const useResult = await player.chooseUseTarget(vcard, cardResult.cards, true, false).set("prompt", `随谏：选择${get.translation(vcard)}的目标`).set("addCount", false).forResult();
                    if (!useResult.bool) {
                        return;
                    }
                },
                subSkill: {
                    reset: {
                        trigger: {
                            global: ["phaseBegin","roundStart"],
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            if (event.triggername == "phaseBegin") {
                                player.storage.suijian_count = 0;
                                player.storage.suijian_targets = [];
                            } else {
                                player.storage.suijian_used = [];
                            }
                        },
                        "skill_id": "suijian_reset",
                        sub: true,
                        sourceSkill: "suijian",
                        "_priority": 0,
                    },
                    record: {
                        trigger: {
                            player: "useCard1",
                        },
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            return !!event.card?.storage?.suijian;
                        },
                        content(event, trigger, player) {
                            player.storage.suijian_count = (player.storage.suijian_count || 0) + 1;
                            if (!Array.isArray(player.storage.suijian_used)) {
                                player.storage.suijian_used = [];
                            }
                            const key = trigger.card.storage.suijian_key;
                            if (key && !player.storage.suijian_used.includes(key)) {
                                player.storage.suijian_used.push(key);
                            }
                        },
                        "skill_id": "suijian_record",
                        sub: true,
                        sourceSkill: "suijian",
                        "_priority": 0,
                    },
                },
                "skill_id": "suijian",
                "_priority": 0,
            },
            panfu: {
                init(player) {
                    if (!Array.isArray(player.storage.panfu_groups)) {
                        player.storage.panfu_groups = [player.group];
                    }
                    if (!Array.isArray(player.storage.panfu_targets_round)) {
                        player.storage.panfu_targets_round = [];
                    }
                },
                /** 本轮已通过攀附选择过的目标（playerid），不可再选 */
                isBlockedThisRound(player, target) {
                    if (!player || !target) {
                        return false;
                    }
                    const list = player.storage.panfu_targets_round;
                    if (!Array.isArray(list)) {
                        return false;
                    }
                    return list.includes(target.playerid);
                },
                recordChosenTarget(player, target) {
                    if (!player || !target) {
                        return;
                    }
                    if (!Array.isArray(player.storage.panfu_targets_round)) {
                        player.storage.panfu_targets_round = [];
                    }
                    const id = target.playerid;
                    if (!player.storage.panfu_targets_round.includes(id)) {
                        player.storage.panfu_targets_round.push(id);
                    }
                },
                group: ["panfu_damage","panfu_record"],
                getGroupCount(player) {
                    return (player.storage.panfu_groups || []).length || 1;
                },
                /** 「若目标不为你」分支在获得或视为使用之后，可再发动一次攀附 */
                async offerExtraPanfu(owner) {
                    const r = await owner.chooseBool(get.prompt("panfu"), "是否发动一次〖攀附〗？").set("ai", () => false).forResult();
                    if (!r.bool) {
                        return;
                    }
                    if (!owner.countCards("he") || !game.hasPlayer(t => !lib.skill.panfu.isBlockedThisRound(owner, t))) {
                        return;
                    }
                    const targetResult = await owner
                        .chooseTarget(
                            get.prompt("panfu"),
                            "交给一名本轮未以此法选择过的角色一张牌并变更势力与其相同",
                            (card, p, target) => !lib.skill.panfu.isBlockedThisRound(owner, target)
                        )
                        .set("ai", target => get.attitude(owner, target))
                        .forResult();
                    if (!targetResult.bool || !targetResult.targets?.length) {
                        return;
                    }
                    owner.logSkill("panfu", targetResult.targets);
                    await lib.skill.panfu.activate(owner, targetResult.targets[0]);
                },
                prompt2(player, target) {
                    return `交给${get.translation(target)}一张牌并将势力变更为与其相同。其下一次使用牌后，若目标为你，你摸${get.cnNumber(lib.skill.panfu.getGroupCount(player))}张牌；若目标不为你，你获得或视为使用之，并可以发动一次本技能（不可选择本轮已以此法选择过的角色）`;
                },
                async activate(player, target) {
                    const giveResult = await player.chooseCard(`攀附：交给${get.translation(target)}一张牌`, "he", true).set("ai", card => {
                        return 6 - get.value(card);
                    }).forResult();
                    if (!giveResult.bool || !giveResult.cards?.length) {
                        return false;
                    }
                    await player.give(giveResult.cards, target);
                    if (player.group != target.group) {
                        await player.changeGroup(target.group);
                    }
                    lib.skill.panfu.recordChosenTarget(player, target);
                    target.storage.panfu_effect = {
                        owner: player,
                        groups: lib.skill.panfu.getGroupCount(player),
                    };
                    target.addSkill("panfu_effect");
                    return true;
                },
                enable: "phaseUse",
                usable: 1,
                filter(event, player) {
                    return (
                        player.countCards("he") > 0 &&
                        game.hasPlayer((target) => !lib.skill.panfu.isBlockedThisRound(player, target))
                    );
                },
                filterTarget(card, player, target) {
                    return !lib.skill.panfu.isBlockedThisRound(player, target);
                },
                selectTarget: 1,
                async content(event, trigger, player) {
                    await lib.skill.panfu.activate(player, event.targets[0]);
                },
                subSkill: {
                    damage: {
                        trigger: {
                            player: "damageEnd",
                        },
                        direct: true,
                        filter(event, player) {
                            return (
                                player.countCards("he") > 0 &&
                                game.hasPlayer((target) => !lib.skill.panfu.isBlockedThisRound(player, target))
                            );
                        },
                        async content(event, trigger, player) {
                            const targetResult = await player.chooseTarget(
                                get.prompt("panfu"),
                                "交给一名本轮未以此法选择过的角色一张牌并变更势力与其相同",
                                (card, p, target) => !lib.skill.panfu.isBlockedThisRound(player, target)
                            ).set("ai", target => {
                                return get.attitude(get.player(), target);
                            }).forResult();
                            if (!targetResult.bool || !targetResult.targets?.length) {
                                return;
                            }
                            player.logSkill("panfu", targetResult.targets);
                            await lib.skill.panfu.activate(player, targetResult.targets[0]);
                        },
                        "skill_id": "panfu_damage",
                        sub: true,
                        sourceSkill: "panfu",
                        "_priority": 0,
                    },
                    record: {
                        trigger: {
                            player: ["enterGame","changeGroupAfter"],
                            global: "roundStart",
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            if (event.triggername == "roundStart") {
                                player.storage.panfu_groups = [player.group];
                                player.storage.panfu_targets_round = [];
                                return;
                            }
                            if (!Array.isArray(player.storage.panfu_groups)) {
                                player.storage.panfu_groups = [];
                            }
                            if (!player.storage.panfu_groups.includes(player.group)) {
                                player.storage.panfu_groups.push(player.group);
                            }
                        },
                        "skill_id": "panfu_record",
                        sub: true,
                        sourceSkill: "panfu",
                        "_priority": 0,
                    },
                    effect: {
                        charlotte: true,
                        mark: true,
                        intro: {
                            content(storage) {
                                if (!storage?.owner?.isIn()) {
                                    return "等待其下一次使用牌";
                                }
                                return `下一次使用牌后对${get.translation(storage.owner)}结算攀附`;
                            },
                        },
                        onremove(player) {
                            delete player.storage.panfu_effect;
                        },
                        trigger: {
                            player: "useCardAfter",
                        },
                        forced: true,
                        filter(event, player) {
                            return !!player.storage.panfu_effect?.owner;
                        },
                        async content(event, trigger, player) {
                            const storage = player.storage.panfu_effect || {};
                            const owner = storage.owner;
                            const num = storage.groups || 1;
                            const getGainCards = () => (trigger.cards || []).filter(card => ["o", "d", "e", "j"].includes(get.position(card, true)));
                            player.removeSkill("panfu_effect");
                            if (!owner?.isIn()) {
                                return;
                            }
                            const cardType = get.type(trigger.card, null, false);
                            const targetIncludesOwner = trigger.targets?.includes(owner);
                            const isEquip = cardType == "equip";
                            if (targetIncludesOwner || isEquip) {
                                await owner.draw(num);
                                if (targetIncludesOwner) {
                                    return;
                                }
                            }
                            const gainCards = getGainCards();
                            const useCard = trigger.card;
                            const canUse = !!useCard && get.type(useCard, null, false) != "equip" && owner.hasUseTarget(useCard, true, false);
                            if (canUse && gainCards.length) {
                                const result = await owner.chooseControl("获得此牌", "视为使用之").set("prompt", `攀附：对${get.translation(useCard)}执行一项`).set("ai", () => {
                                    return get.player().getUseValue(useCard) > gainCards.reduce((sum, card) => sum + get.value(card, get.player()), 0) ? "视为使用之" : "获得此牌";
                                }).forResult();
                                if (result.control == "视为使用之") {
                                    await owner.chooseUseTarget(useCard, true, false);
                                    await lib.skill.panfu.offerExtraPanfu(owner);
                                    return;
                                }
                                const cards = getGainCards();
                                if (cards.length) {
                                    await owner.gain(cards, "gain2");
                                }
                                await lib.skill.panfu.offerExtraPanfu(owner);
                                return;
                            }
                            if (canUse) {
                                await owner.chooseUseTarget(useCard, true, false);
                                await lib.skill.panfu.offerExtraPanfu(owner);
                                return;
                            }
                            const cards = getGainCards();
                            if (cards.length) {
                                await owner.gain(cards, "gain2");
                                await lib.skill.panfu.offerExtraPanfu(owner);
                            }
                        },
                        "skill_id": "panfu_effect",
                        sub: true,
                        sourceSkill: "panfu",
                        "_priority": 0,
                    },
                },
                "skill_id": "panfu",
                "_priority": 0,
            },
            xiaxu: {
                trigger: {
                    player: ["shaMiss","eventNeutralized"],
                },
                direct: true,
                filter(event, player, name) {
                    if (player.hasSkill("xiaxu_used", null, null, false)) {
                        return false;
                    }
                    if (name == "shaMiss") {
                        return true;
                    }
                    if (event.type != "card" && event.name != "_wuxie") {
                        return false;
                    }
                    return !!event.card;
                },
                async content(event, trigger, player) {
                    const result = await player.chooseBool(get.prompt("xiaxu"), "视为使用一张【戮力同心】并受到1点火焰伤害").set("ai", () => true).forResult();
                    if (!result.bool) {
                        return;
                    }
                    player.logSkill("xiaxu");
                    player.addTempSkill("xiaxu_used", "phaseBegin");
                    if (player.hasUseTarget({ name: "lulitongxin", isCard: true }, true, false)) {
                        await player.chooseUseTarget({ name: "lulitongxin", isCard: true }, true, false);
                    }
                    await player.damage("fire");
                },
                subSkill: {
                    used: {
                        charlotte: true,
                        "skill_id": "xiaxu_used",
                        sub: true,
                        sourceSkill: "xiaxu",
                        "_priority": 0,
                    },
                },
                "skill_id": "xiaxu",
                "_priority": 0,
            },
            lifu: {
                init(player) {
                    if (!Array.isArray(player.storage.lifu_recover_history)) {
                        player.storage.lifu_recover_history = [];
                    }
                    if (typeof player.storage.lifu_count != "number") {
                        player.storage.lifu_count = 0;
                    }
                },
                getGainCardCount(target) {
                    return target.getHistory("gain").reduce((sum, evt) => sum + (evt.cards?.length || 0), 0);
                },
                getThreshold(player) {
                    return (player.storage.lifu_count || 0) + 2;
                },
                getRecoverCount(player, target) {
                    return player.getStorage("lifu_recover_history").filter(current => current == target).length;
                },
                getEventTargets(event, name) {
                    if (name == "damageSource") {
                        return event.source?.isIn() ? [event.source] : [];
                    }
                    if (name == "recoverAfter") {
                        return event.player?.isIn() ? [event.player] : [];
                    }
                    return game.filterPlayer(target => event.getg?.(target)?.length > 0);
                },
                isValidTarget(target, player, name) {
                    if (!target || target == player || !target.isIn() || target.group == player.group) {
                        return false;
                    }
                    if (lib.skill.lifu.getGainCardCount(target) > target.hp) {
                        return true;
                    }
                    const threshold = lib.skill.lifu.getThreshold(player);
                    if (name == "damageSource") {
                        return target.getHistory("sourceDamage").length == threshold;
                    }
                    if (name == "recoverAfter") {
                        return lib.skill.lifu.getRecoverCount(player, target) + 1 == threshold;
                    }
                    return target.getHistory("gain").length == threshold;
                },
                group: ["lifu_record","lifu_reset"],
                trigger: {
                    global: ["gainAfter","equipAfter","addJudgeAfter","loseAsyncAfter","addToExpansionAfter","damageSource","recoverAfter"],
                },
                direct: true,
                filter(event, player, name) {
                    if (player.hasSkill("lifu_used", null, null, false)) {
                        return false;
                    }
                    return lib.skill.lifu.getEventTargets(event, name).some(target => lib.skill.lifu.isValidTarget(target, player, name));
                },
                async content(event, trigger, player) {
                    const targets = lib.skill.lifu.getEventTargets(trigger, event.triggername).filter(target => lib.skill.lifu.isValidTarget(target, player, event.triggername));
                    if (!targets.length) {
                        return;
                    }
                    const result = await player.chooseTarget(get.prompt("lifu"), "变更势力与一名符合条件的角色相同", (card, player, target) => {
                        return get.event().targets.includes(target);
                    }).set("targets", targets).set("ai", target => {
                        return get.attitude(get.player(), target);
                    }).forResult();
                    if (!result.bool || !result.targets?.length) {
                        return;
                    }
                    const target = result.targets[0];
                    player.logSkill("lifu", target);
                    player.storage.lifu_count = (player.storage.lifu_count || 0) + 1;
                    player.addTempSkill("lifu_used", "phaseBegin");
                    await player.changeGroup(target.group);
                },
                subSkill: {
                    record: {
                        trigger: {
                            global: "recoverAfter",
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            if (!Array.isArray(player.storage.lifu_recover_history)) {
                                player.storage.lifu_recover_history = [];
                            }
                            if (trigger.player?.isIn()) {
                                player.storage.lifu_recover_history.push(trigger.player);
                            }
                        },
                        "skill_id": "lifu_record",
                        sub: true,
                        sourceSkill: "lifu",
                        "_priority": 0,
                    },
                    reset: {
                        trigger: {
                            global: ["phaseBegin","roundStart"],
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            if (event.triggername == "roundStart") {
                                player.storage.lifu_count = 0;
                            } else {
                                player.storage.lifu_recover_history = [];
                            }
                        },
                        "skill_id": "lifu_reset",
                        sub: true,
                        sourceSkill: "lifu",
                        "_priority": 0,
                    },
                    used: {
                        charlotte: true,
                        "skill_id": "lifu_used",
                        sub: true,
                        sourceSkill: "lifu",
                        "_priority": 0,
                    },
                },
                "skill_id": "lifu",
                "_priority": 0,
            },
            qiushuo: {
                getNum(player, target) {
                    let num = 0;
                    if (target.countCards("h") > player.countCards("h")) {
                        num++;
                    }
                    if (target.hp > player.hp) {
                        num++;
                    }
                    if (target.maxHp > player.maxHp) {
                        num++;
                    }
                    return num;
                },
                trigger: {
                    player: ["damageEnd","changeGroupAfter"],
                },
                direct: true,
                filter(event, player) {
                    if (player.hasSkill("qiushuo_used", null, null, false)) {
                        return false;
                    }
                    return game.hasPlayer(target => target.group == player.group && target.countCards("hej") > 0 && lib.skill.qiushuo.getNum(player, target) > 0);
                },
                async content(event, trigger, player) {
                    player.addTempSkill("qiushuo_used", "phaseBegin");
                    const result = await player.chooseTarget(get.prompt("qiushuo"), "选择一名同势力角色，按其大于你的项目数获得其区域内的牌", (card, player, target) => {
                        return target.group == player.group && target.countCards("hej") > 0 && lib.skill.qiushuo.getNum(player, target) > 0;
                    }).set("ai", target => {
                        return -get.attitude(get.player(), target) + lib.skill.qiushuo.getNum(get.player(), target);
                    }).forResult();
                    if (!result.bool || !result.targets?.length) {
                        return;
                    }
                    const target = result.targets[0];
                    const num = Math.min(lib.skill.qiushuo.getNum(player, target), target.countCards("hej"));
                    if (num <= 0) {
                        return;
                    }
                    player.logSkill("qiushuo", target);
                    await player.gainPlayerCard(target, num, "hej", true);
                },
                subSkill: {
                    used: {
                        charlotte: true,
                        "skill_id": "qiushuo_used",
                        sub: true,
                        sourceSkill: "qiushuo",
                        "_priority": 0,
                    },
                },
                "skill_id": "qiushuo",
                "_priority": 0,
            },
            beiying: {
                trigger: {
                    global: "damageEnd",
                },
                direct: true,
                filter(event, player) {
                    if (player.hasSkill("beiying_used", null, null, false)) {
                        return false;
                    }
                    const source = event.source;
                    return event.player && event.player != player && event.player.isIn() && event.player.group == player.group && source && source.isIn() && source.group && source.group != player.group && player.canUse({ name: "qichen_lianjunshengyan", isCard: true }, source, false);
                },
                async content(event, trigger, player) {
                    const source = trigger.source;
                    const result = await player.chooseBool(get.prompt("beiying", trigger.player), `视为使用一张指定势力为${get.translation(source)}的【联军盛宴】，然后变更势力与其相同`).set("ai", () => true).forResult();
                    if (!result.bool) {
                        return;
                    }
                    player.logSkill("beiying", [trigger.player, source]);
                    player.addTempSkill("beiying_used", "phaseBegin");
                    await player.useCard({ name: "qichen_lianjunshengyan", isCard: true }, source);
                    if (source.isIn() && player.group != source.group) {
                        await player.changeGroup(source.group);
                    }
                },
                subSkill: {
                    used: {
                        charlotte: true,
                        "skill_id": "beiying_used",
                        sub: true,
                        sourceSkill: "beiying",
                        "_priority": 0,
                    },
                },
                "skill_id": "beiying",
                "_priority": 0,
            },
            er_shunshi: {
                isMaxHandcard(target) {
                    const num = target.countCards("h");
                    return game.players.every(current => current.countCards("h") <= num);
                },
                addRangeIn(source, player) {
                    if (!Array.isArray(source.storage.er_yanpu_range_in)) {
                        source.storage.er_yanpu_range_in = [];
                    }
                    source.storage.er_yanpu_range_in.add(player);
                    source.addTempSkill("er_yanpu_range", "roundStart");
                    source.markSkill("er_yanpu_range");
                },
                trigger: {
                    target: "useCardToTargeted",
                },
                forced: true,
                filter(event, player) {
                    const source = event.player;
                    return source && source != player && source.isIn() && source.group != player.group && lib.skill.er_shunshi.isMaxHandcard(source);
                },
                async content(event, trigger, player) {
                    const source = trigger.player;
                    if (player.group != source.group) {
                        await player.changeGroup(source.group);
                    }
                    await player.draw();
                    lib.skill.er_shunshi.addRangeIn(source, player);
                },
                "skill_id": "er_shunshi",
                "_priority": 0,
            },
            er_tuizhou: {
                addRangeOut(source, player) {
                    if (!Array.isArray(source.storage.er_yanpu_range_out)) {
                        source.storage.er_yanpu_range_out = [];
                    }
                    source.storage.er_yanpu_range_out.add(player);
                    source.addTempSkill("er_yanpu_range", "roundStart");
                    source.markSkill("er_yanpu_range");
                },
                trigger: {
                    global: "damageEnd",
                },
                direct: true,
                filter(event, player) {
                    return event.player && event.player != player && event.player.isIn() && event.player.inRange(player);
                },
                async content(event, trigger, player) {
                    const target = trigger.player;
                    const result = await player.chooseBool(get.prompt("er_tuizhou", target), `可以将任意张牌交给${get.translation(target)}，本轮你视为其攻击范围外`).set("ai", () => {
                        return get.attitude(get.player(), target) > 0;
                    }).forResult();
                    if (!result.bool) {
                        return;
                    }
                    player.logSkill("er_tuizhou", target);
                    if (player.countCards("he") > 0) {
                        const cardResult = await player.chooseCard(`推舟：交给${get.translation(target)}任意张牌（可取消）`, [1, Infinity], "he").set("ai", card => {
                            return get.attitude(get.player(), target) > 0 ? 6 - get.value(card) : 0;
                        }).forResult();
                        if (cardResult.bool && cardResult.cards?.length) {
                            await player.give(cardResult.cards, target);
                        }
                    }
                    lib.skill.er_tuizhou.addRangeOut(target, player);
                    await lib.skill.er_jichou.tryUse(player);
                },
                "skill_id": "er_tuizhou",
                "_priority": 0,
            },
            er_jichou: {
                mark: true,
                marktext: "筹",
                intro: {
                    content(storage, player) {
                        const targets = lib.skill.er_jichou.getRangePlayers(player);
                        return "攻击范围含有你的角色：" + (targets.length ? get.translation(targets) : "无");
                    },
                },
                init(player) {
                    player.storage.er_jichou_range_count = lib.skill.er_jichou.getRangeCount(player);
                    player.markSkill("er_jichou");
                },
                getRangePlayers(player) {
                    return game.filterPlayer(current => current != player && current.isIn() && current.inRange(player));
                },
                getRangeCount(player) {
                    return lib.skill.er_jichou.getRangePlayers(player).length;
                },
                async tryUse(player) {
                    const previous = typeof player.storage.er_jichou_range_count == "number" ? player.storage.er_jichou_range_count : lib.skill.er_jichou.getRangeCount(player);
                    const current = lib.skill.er_jichou.getRangeCount(player);
                    player.storage.er_jichou_range_count = current;
                    player.markSkill("er_jichou");
                    if (current >= previous || !player.hasUseTarget({ name: "yuanjiao", isCard: true }, true, false)) {
                        return;
                    }
                    const result = await player.chooseBool(get.prompt("er_jichou"), "攻击范围含有你的角色数减少，是否视为使用一张【远交近攻】？").set("ai", () => true).forResult();
                    if (!result.bool) {
                        return;
                    }
                    player.logSkill("er_jichou");
                    await player.chooseUseTarget({ name: "yuanjiao", isCard: true }, true, false);
                },
                group: "er_jichou_check",
                subSkill: {
                    check: {
                        trigger: {
                            player: "enterGame",
                            global: ["phaseBefore","phaseBegin","roundStart","equipAfter","loseAfter","loseAsyncAfter","gainAfter","addJudgeAfter","addToExpansionAfter","changeGroupAfter","damageEnd"],
                        },
                        forced: true,
                        popup: false,
                        filter(event, player, name) {
                            if (name == "phaseBefore" && game.phaseNumber != 0) {
                                return false;
                            }
                            return true;
                        },
                        async content(event, trigger, player) {
                            await lib.skill.er_jichou.tryUse(player);
                        },
                        "skill_id": "er_jichou_check",
                        sub: true,
                        sourceSkill: "er_jichou",
                        "_priority": 0,
                    },
                },
                "skill_id": "er_jichou",
                "_priority": 0,
            },
            er_yanpu_range: {
                charlotte: true,
                mark: true,
                intro: {
                    content(storage, player) {
                        const rangeIn = player.getStorage("er_yanpu_range_in");
                        const rangeOut = player.getStorage("er_yanpu_range_out");
                        const str = [];
                        if (rangeIn.length) {
                            str.push(`${get.translation(rangeIn)}视为在你的攻击范围内`);
                        }
                        if (rangeOut.length) {
                            str.push(`${get.translation(rangeOut)}视为在你的攻击范围外`);
                        }
                        return str.length ? str.join("<br>") : "无";
                    },
                },
                onremove(player) {
                    delete player.storage.er_yanpu_range_in;
                    delete player.storage.er_yanpu_range_out;
                },
                mod: {
                    inRange(from, to) {
                        if (from.getStorage("er_yanpu_range_out").includes(to)) {
                            return false;
                        }
                        if (from.getStorage("er_yanpu_range_in").includes(to)) {
                            return true;
                        }
                    },
                },
                "skill_id": "er_yanpu_range",
                "_priority": 0,
            },
            yishu: {
                getCards(player) {
                    if (!Array.isArray(player.storage.yishu_cards)) {
                        player.storage.yishu_cards = [];
                    }
                    return player.storage.yishu_cards;
                },
                clearFakeCards(player, ids) {
                    const cards = player.getCards("s", card => {
                        if (!card.hasGaintag("yishu_tag")) {
                            return false;
                        }
                        return !ids || ids.includes(card._cardid);
                    });
                    game.deleteFakeCards(cards);
                },
                syncCards(player) {
                    const cards = lib.skill.yishu.getCards(player);
                    const valid = cards.filter(card => get.position(card, true) == "c");
                    if (valid.length != cards.length) {
                        const validIds = valid.map(card => card.cardid);
                        lib.skill.yishu.clearFakeCards(player, player.getCards("s", card => card.hasGaintag("yishu_tag") && !validIds.includes(card._cardid)).map(card => card._cardid));
                        player.storage.yishu_cards = valid;
                    }
                    if (!player.storage.yishu_cards.length && player.hasSkill("yishu_view", null, null, false)) {
                        player.removeSkill("yishu_view");
                    }
                    return player.storage.yishu_cards;
                },
                rebuildFakeCards(player) {
                    lib.skill.yishu.clearFakeCards(player);
                    const cards = lib.skill.yishu.syncCards(player);
                    if (cards.length) {
                        game.addCardKnower(cards, player);
                        player.directgains(game.createFakeCards(cards), null, "yishu_tag");
                    }
                },
                addCards(player, cards) {
                    const storage = lib.skill.yishu.syncCards(player);
                    for (const card of cards) {
                        if (get.position(card, true) == "c" && !storage.some(cardx => cardx.cardid == card.cardid)) {
                            storage.push(card);
                        }
                    }
                    if (!storage.length) {
                        return;
                    }
                    game.addCardKnower(storage, player);
                    if (!player.hasSkill("yishu_view", null, null, false)) {
                        player.addSkill("yishu_view");
                    } else {
                        lib.skill.yishu.rebuildFakeCards(player);
                    }
                },
                canUse(card, player, event) {
                    const current = event && get.itemtype(event) == "event" ? event : _status.event;
                    const phaseUse = current?.getParent?.("phaseUse") || _status.event?.getParent?.("phaseUse");
                    if (_status.currentPhase != player || !phaseUse) {
                        return false;
                    }
                    const info = get.info(card);
                    if (info?.notarget) {
                        return lib.filter.cardEnabled(card, player, phaseUse) && lib.filter.cardUsable(card, player, phaseUse);
                    }
                    return player.hasUseTarget(card, undefined, phaseUse);
                },
                isYishuGain(event, player) {
                    if (event.yishu_gain || event.getParent?.().yishu_gain || event.getParent?.(2)?.yishu_gain || event.getParent?.().name == "yishu") {
                        return true;
                    }
                    const cards = event.getg?.(player) || [];
                    const map = event.gaintag_map || {};
                    return cards.length > 0 && cards.every(card => map[card.cardid]?.includes("yishu"));
                },
                async promptGain(player, event) {
                    const cards = lib.skill.yishu.syncCards(player).slice();
                    if (!cards.length || player.countCards("h") < cards.length) {
                        return false;
                    }
                    const result = await player.chooseCard(`倚树：选择${get.cnNumber(cards.length)}张手牌交换${get.translation(cards)}`, cards.length, "h").set("ai", card => 6 - get.value(card)).forResult();
                    if (!result.bool) {
                        return false;
                    }
                    const exchangeCards = result.cards;
                    player.logSkill("yishu");
                    const ids = cards.map(card => card.cardid);
                    lib.skill.yishu.clearFakeCards(player, ids);
                    player.storage.yishu_cards = player.getStorage("yishu_cards").filter(card => !ids.includes(card.cardid));
                    await game.cardsGotoOrdering(cards);
                    const next = player.gain(cards, "gain2");
                    next.yishu_gain = true;
                    next.gaintag.add("yishu");
                    await next;
                    player.removeGaintag("yishu", cards);
                    game.log(player, "将", exchangeCards, "置于牌堆底");
                    await player.lose(exchangeCards, ui.cardPile);
                    player.storage.yishu_cards = exchangeCards.filter(card => get.position(card, true) == "c");
                    if (player.storage.yishu_cards.length) {
                        game.addCardKnower(player.storage.yishu_cards, player);
                        if (!player.hasSkill("yishu_view", null, null, false)) {
                            player.addSkill("yishu_view");
                        } else {
                            lib.skill.yishu.rebuildFakeCards(player);
                        }
                    } else if (player.hasSkill("yishu_view", null, null, false)) {
                        player.removeSkill("yishu_view");
                    }
                    const discardNum = Math.min(player.storage.daoyin_gain_count || 0, player.countDiscardableCards(player, "he"));
                    if (discardNum > 0) {
                        await player.chooseToDiscard(`倚树：弃置${get.cnNumber(discardNum)}张牌`, discardNum, "he", true);
                    }
                    return true;
                },
                async activate(player, event) {
                    const maxNum = Math.min(Math.max(1, player.hp), ui.cardPile.childElementCount);
                    if (maxNum <= 0) {
                        return;
                    }
                    let num = maxNum;
                    if (maxNum > 1) {
                        const list = Array.from({ length: maxNum }, (_, index) => `${index + 1}`);
                        const result = await player.chooseControl(list).set("prompt", `倚树：选择观看牌堆底的牌数（至多${get.cnNumber(maxNum)}张）`).set("ai", () => list[list.length - 1]).forResult();
                        num = parseInt(result.control) || maxNum;
                    }
                    const cards = get.bottomCards(num, true);
                    if (!cards.length) {
                        return;
                    }
                    await player.viewCards("倚树：牌堆底的牌", cards);
                    lib.skill.yishu.addCards(player, cards);
                },
                trigger: {
                    player: "damageBegin4",
                    global: ["gainAfter","equipAfter","addJudgeAfter","loseAsyncAfter","addToExpansionAfter"],
                },
                direct: true,
                group: ["yishu_gain","yishu_sync"],
                filter(event, player, name) {
                    if (name == "damageBegin4") {
                        return player.hp > 0;
                    }
                    const cards = event.getg?.(player) || [];
                    return player.hp > 0 && cards.length >= 2 && !lib.skill.yishu.isYishuGain(event, player);
                },
                async content(event, trigger, player) {
                    const result = await player.chooseBool(get.prompt("yishu"), `观看牌堆底至多${get.cnNumber(player.hp)}张牌，以此法观看的牌始终对你可见且你可以如手牌般使用或打出`).set("ai", () => true).forResult();
                    if (!result.bool) {
                        return;
                    }
                    player.logSkill("yishu");
                    await lib.skill.yishu.activate(player, event);
                },
                subSkill: {
                    tag: {
                        charlotte: true,
                        "skill_id": "yishu_tag",
                        sub: true,
                        sourceSkill: "yishu",
                        "_priority": 0,
                    },
                    view: {
                        charlotte: true,
                        mark: true,
                        intro: {
                            content: "你可以如手牌般使用或打出以【倚树】观看的牌",
                        },
                        init(player) {
                            lib.skill.yishu.rebuildFakeCards(player);
                        },
                        onremove(player) {
                            lib.skill.yishu.clearFakeCards(player);
                            if (!lib.skill.yishu.getCards(player).length) {
                                delete player.storage.yishu_cards;
                            }
                        },
                        trigger: {
                            player: ["useCardBefore","respondBefore"],
                        },
                        forced: true,
                        popup: false,
                        firstDo: true,
                        filter(event, player) {
                            const fakeCards = player.getCards("s", card => card.hasGaintag("yishu_tag"));
                            return event.cards?.some(card => fakeCards.includes(card));
                        },
                        async content(event, trigger, player) {
                            const fakeCards = player.getCards("s", card => card.hasGaintag("yishu_tag"));
                            const realCards = lib.skill.yishu.syncCards(player);
                            const usedFakes = [];
                            const usedIds = [];
                            trigger.cards = trigger.cards.map(card => {
                                if (!fakeCards.includes(card)) {
                                    return card;
                                }
                                const real = realCards.find(cardx => cardx.cardid == card._cardid);
                                if (real) {
                                    usedFakes.push(card);
                                    usedIds.push(real.cardid);
                                    return real;
                                }
                                return card;
                            });
                            if (trigger.card?.cards) {
                                trigger.card.cards = trigger.cards;
                            }
                            if (usedIds.length) {
                                player.storage.yishu_cards = player.getStorage("yishu_cards").filter(card => !usedIds.includes(card.cardid));
                                lib.skill.yishu.clearFakeCards(player, usedIds);
                                if (!player.storage.yishu_cards.length) {
                                    player.removeSkill("yishu_view");
                                }
                                await game.cardsGotoOrdering(trigger.cards.filter(card => usedIds.includes(card.cardid) && get.position(card, true) == "c"));
                            }
                            game.deleteFakeCards(usedFakes);
                        },
                        "skill_id": "yishu_view",
                        sub: true,
                        sourceSkill: "yishu",
                        "_priority": 0,
                    },
                    gain: {
                        trigger: {
                            global: "phaseBegin",
                        },
                        charlotte: true,
                        direct: true,
                        popup: false,
                        filter(event, player) {
                            const cards = player.getStorage("yishu_cards");
                            return cards.length > 0 && player.countCards("h") >= cards.length;
                        },
                        async content(event, trigger, player) {
                            await lib.skill.yishu.promptGain(player, event);
                        },
                        "skill_id": "yishu_gain",
                        sub: true,
                        sourceSkill: "yishu",
                        "_priority": 0,
                    },
                    sync: {
                        trigger: {
                            global: ["gainEnd","equipEnd","addJudgeEnd","loseEnd","loseAsyncEnd","addToExpansionEnd","cardsGotoOrderingBegin"],
                        },
                        silent: true,
                        charlotte: true,
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            const cards = player.getStorage("yishu_cards");
                            return cards.length > 0 && event.cards?.some(card => cards.includes(card));
                        },
                        content(event, trigger, player) {
                            lib.skill.yishu.syncCards(player);
                        },
                        "skill_id": "yishu_sync",
                        sub: true,
                        sourceSkill: "yishu",
                        "_priority": 1,
                    },
                },
                "skill_id": "yishu",
                "_priority": 0,
            },
            daoyin: {
                locked: true,
                mark: true,
                marktext: "荫",
                intro: {
                    content(storage, player) {
                        const gain = player.storage.daoyin_gain_count || 0;
                        const dead = lib.skill.daoyin.getDeadCount();
                        return `本轮获得牌次数：${gain}<br>已死亡角色数：${dead}<br>手牌上限+${lib.skill.daoyin.getBonus(player)}`;
                    },
                },
                init(player) {
                    if (typeof player.storage.daoyin_gain_count != "number") {
                        player.storage.daoyin_gain_count = 0;
                    }
                },
                getDeadCount() {
                    return game.dead.length;
                },
                getBonus(player) {
                    return (player.storage.daoyin_gain_count || 0) + lib.skill.daoyin.getDeadCount();
                },
                mod: {
                    maxHandcard(player, num) {
                        return num + lib.skill.daoyin.getBonus(player);
                    },
                },
                group: ["daoyin_record","daoyin_reset","daoyin_draw"],
                subSkill: {
                    record: {
                        trigger: {
                            global: ["gainAfter","equipAfter","addJudgeAfter","loseAsyncAfter","addToExpansionAfter"],
                        },
                        forced: true,
                        silent: true,
                        charlotte: true,
                        popup: false,
                        filter(event, player) {
                            return (event.getg?.(player) || []).length > 0;
                        },
                        content(event, trigger, player) {
                            player.storage.daoyin_gain_count = (player.storage.daoyin_gain_count || 0) + 1;
                            player.markSkill("daoyin");
                        },
                        "skill_id": "daoyin_record",
                        sub: true,
                        sourceSkill: "daoyin",
                        "_priority": 0,
                    },
                    reset: {
                        trigger: {
                            global: "roundStart",
                        },
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            player.storage.daoyin_gain_count = 0;
                            player.markSkill("daoyin");
                        },
                        "skill_id": "daoyin_reset",
                        sub: true,
                        sourceSkill: "daoyin",
                        "_priority": 0,
                    },
                    draw: {
                        trigger: {
                            global: "phaseEnd",
                        },
                        forced: true,
                        filter(event, player) {
                            return player.countCards("h") == 0 && player.getHandcardLimit() > 0;
                        },
                        async content(event, trigger, player) {
                            let maxH = 0;
                            game.filterPlayer(cur => {
                                maxH = Math.max(maxH, cur.countCards("h"));
                            });
                            const cap = Math.min(player.getHandcardLimit(), maxH);
                            if (cap > player.countCards("h")) {
                                await player.drawTo(cap);
                            }
                        },
                        "skill_id": "daoyin_draw",
                        sub: true,
                        sourceSkill: "daoyin",
                        "_priority": 0,
                    },
                },
                "skill_id": "daoyin",
                "_priority": 0,
            },
            wangshi: {
                async discardOpinions(result, player) {
                    const lose_list = [];
                    for (const opinion of result.opinions || []) {
                        for (const [target, card] of result[opinion] || []) {
                            if (get.itemtype(card) != "card") {
                                continue;
                            }
                            const list = lose_list.find(item => item[0] == target);
                            if (list) {
                                list[1].push(card);
                            } else {
                                lose_list.push([target, [card]]);
                            }
                        }
                    }
                    if (lose_list.length) {
                        await game
                            .loseAsync({
                                lose_list,
                                discarder: player,
                            })
                            .setContent("discardMultiple");
                    }
                },
                getOpinion(result, target) {
                    for (const opinion of result.opinions || []) {
                        if ((result[opinion] || []).some(item => item[0] == target)) {
                            return opinion;
                        }
                    }
                    return null;
                },
                trigger: {
                    global: "phaseEnd",
                },
                direct: true,
                group: ["wangshi_record","wangshi_reset"],
                filter(event, player) {
                    return player.storage.wangshi_targeted && game.hasPlayer(current => current.getDamagedHp() <= player.getDamagedHp() && current.countCards("h") > 0);
                },
                async content(event, trigger, player) {
                    const targets = game.filterPlayer(current => current != player && current.getDamagedHp() <= player.getDamagedHp()).sortBySeat();
                    player.logSkill("wangshi", targets);
                    await player.chooseToDebate([player].concat(targets)).set("callback", async (event, trigger, player) => {
                        const result = event.debateResult;
                        const limit = Math.max(0, player.maxHp);
                        const hand = player.countCards("h");
                        if (hand < limit) {
                            await player.draw(limit - hand);
                        } else if (hand > limit) {
                            await player.chooseToDiscard(`罔时：将手牌调整为${get.cnNumber(limit)}张`, hand - limit, "h", true);
                        }
                        if (!result.opinion) {
                            await player.loseMaxHp();
                            await lib.skill.wangshi.discardOpinions(result, player);
                            return;
                        }
                        if (!result.targets.includes(player)) {
                            return;
                        }
                        const playerOpinion = lib.skill.wangshi.getOpinion(result, player);
                        const num = result.targets.filter(target => target != player && lib.skill.wangshi.getOpinion(result, target) != playerOpinion).length;
                        const discardNum = Math.min(num, player.countDiscardableCards(player, "he"));
                        if (discardNum > 0) {
                            await player.chooseToDiscard(`罔时：弃置${get.cnNumber(discardNum)}张牌`, discardNum, "he", true);
                        }
                    });
                },
                subSkill: {
                    record: {
                        trigger: {
                            target: "useCardToTargeted",
                        },
                        silent: true,
                        charlotte: true,
                        forced: true,
                        popup: false,
                        firstDo: true,
                        content(event, trigger, player) {
                            player.storage.wangshi_targeted = true;
                        },
                        "skill_id": "wangshi_record",
                        sub: true,
                        sourceSkill: "wangshi",
                        "_priority": 10,
                    },
                    reset: {
                        trigger: {
                            global: "phaseBegin",
                        },
                        silent: true,
                        charlotte: true,
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            player.storage.wangshi_targeted = false;
                        },
                        "skill_id": "wangshi_reset",
                        sub: true,
                        sourceSkill: "wangshi",
                        "_priority": 0,
                    },
                },
                "skill_id": "wangshi",
                "_priority": 0,
            },
            xianxu: {
                locked: true,
                trigger: {
                    player: "damageBegin4",
                    target: "useCardToTargeted",
                },
                forced: true,
                filter(event, player, name) {
                    if (name == "damageBegin4") {
                        return event.num >= player.hp;
                    }
                    return player.isDamaged() && get.type2(event.card) == "trick";
                },
                async content(event, trigger, player) {
                    await player.loseMaxHp();
                    if (event.triggername == "damageBegin4") {
                        trigger.cancel();
                    } else {
                        trigger.getParent().excluded.add(player);
                        game.log(trigger.card, "对", player, "无效");
                    }
                },
                group: ["xianxu_record", "xianxu_recordlose", "xianxu_gain", "xianxu_reset"],
                subSkill: {
                    record: {
                        trigger: {
                            target: "useCardToTargeted",
                        },
                        silent: true,
                        charlotte: true,
                        forced: true,
                        popup: false,
                        firstDo: true,
                        content(event, trigger, player) {
                            player.storage.xianxu_targeted = true;
                        },
                        "skill_id": "xianxu_record",
                        sub: true,
                        sourceSkill: "xianxu",
                        "_priority": 10,
                    },
                    recordlose: {
                        trigger: {
                            global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
                        },
                        silent: true,
                        charlotte: true,
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            return !!_status.currentPhase && player.isIn();
                        },
                        content(event, trigger, player) {
                            if (trigger.name == "loseAsyncAfter") {
                                if (typeof trigger.getl == "function") {
                                    const lost = trigger.getl(player)?.cards2;
                                    if (lost?.length) {
                                        player.storage.xianxu_lost = true;
                                    }
                                }
                                return;
                            }
                            if (trigger.name == "cardsDiscardAfter") {
                                const src =
                                    trigger.player || trigger.getParent?.()?.player || trigger.discarder || trigger.source;
                                const cdCards = [].concat(trigger.cards || []).concat(trigger.cards2 || []);
                                if (src === player && cdCards.filter(Boolean).length) {
                                    player.storage.xianxu_lost = true;
                                }
                                return;
                            }
                            if (trigger.player === player) {
                                const cards = [].concat(trigger.cards || []).concat(trigger.cards2 || []);
                                if (cards.filter(Boolean).length) {
                                    player.storage.xianxu_lost = true;
                                }
                            }
                        },
                        "skill_id": "xianxu_recordlose",
                        sub: true,
                        sourceSkill: "xianxu",
                        "_priority": 0,
                    },
                    gain: {
                        trigger: {
                            global: "phaseJieshuBegin",
                        },
                        forced: true,
                        locked: true,
                        filter(event, player) {
                            return (
                                player.maxHp < game.countPlayer() * 2 &&
                                (!!player.storage.xianxu_lost || !player.storage.xianxu_targeted)
                            );
                        },
                        async content(event, trigger, player) {
                            await player.gainMaxHp();
                        },
                        "skill_id": "xianxu_gain",
                        sub: true,
                        sourceSkill: "xianxu",
                        "_priority": 0,
                    },
                    reset: {
                        trigger: {
                            global: "phaseBegin",
                        },
                        silent: true,
                        charlotte: true,
                        forced: true,
                        popup: false,
                        content(event, trigger, player) {
                            player.storage.xianxu_targeted = false;
                            player.storage.xianxu_lost = false;
                        },
                        "skill_id": "xianxu_reset",
                        sub: true,
                        sourceSkill: "xianxu",
                        "_priority": 0,
                    },
                },
                "skill_id": "xianxu",
                "_priority": 10,
            },
            qichen_zhenshi: {
                init(player) {
                    player.storage.qichen_zhenshi_round = 0;
                },
                trigger: {
                    player: ["loseAfter", "gainAfter"],
                    global: ["equipAfter", "addJudgeAfter", "loseAsyncAfter", "addToExpansionAfter"],
                },
                forced: true,
                getLostHearts(event, player) {
                    if (typeof event.getl !== "function") {
                        return [];
                    }
                    const lost = event.getl(player)?.cards2 || [];
                    return lost.filter(card => get.suit(card, player) == "heart");
                },
                gainedFromOthers(event, player) {
                    if (event.name != "gain" || event.player != player) {
                        return false;
                    }
                    if (event.giver && event.giver != player) {
                        return true;
                    }
                    if (typeof event.getg != "function" || typeof event.getl != "function") {
                        return false;
                    }
                    const gains = event.getg(player) || [];
                    if (!gains.length) {
                        return false;
                    }
                    return game.hasPlayer(current => current != player && event.getl(current)?.cards2?.some(card => gains.includes(card)));
                },
                getOptions(player, num) {
                    const options = [];
                    if (player.countCards("he") && game.hasPlayer(current => current != player)) {
                        options.push([1, "交给一名其他角色任意张牌"]);
                    }
                    if (player.countCards("h") && game.hasPlayer(current => current != player && current.group != player.group && current.countCards("h"))) {
                        options.push([2, `与不同势力角色拼点${get.cnNumber(num)}次`]);
                    }
                    let maxHand = 0;
                    game.filterPlayer(current => {
                        maxHand = Math.max(maxHand, current.countCards("h"));
                    });
                    if (game.hasPlayer(current => current.countCards("h") == maxHand && current.hasUseTarget({ name: "qichen_yiyi", isCard: true }, false))) {
                        options.push([3, "令手牌数最多的角色视为使用一张【以逸待劳】"]);
                    }
                    return options;
                },
                filter(event, player) {
                    if (player.storage.qichen_zhenshi_busy) {
                        return false;
                    }
                    return lib.skill.qichen_zhenshi.getLostHearts(event, player).length > 0 || lib.skill.qichen_zhenshi.gainedFromOthers(event, player);
                },
                async content(event, trigger, player) {
                    player.storage.qichen_zhenshi_busy = true;
                    try {
                        player.storage.qichen_zhenshi_round = (player.storage.qichen_zhenshi_round || 0) + 1;
                        const num = player.storage.qichen_zhenshi_round;
                        const options = lib.skill.qichen_zhenshi.getOptions(player, num);
                        if (!options.length) {
                            return;
                        }
                        const need = Math.min(num, options.length);
                        let links;
                        if (options.length <= need) {
                            links = options.map(item => item[0]);
                        } else {
                            const result = await player.chooseButton(
                                [`轸失：请选择至少${get.cnNumber(need)}项依次执行`, [options, "textbutton"]],
                                [need, options.length],
                                true
                            ).set("ai", button => {
                                const item = button.link;
                                if (item == 1) return player.countCards("he") > 2 ? 2 : 0.5;
                                if (item == 2) return 1.5;
                                return 2.5;
                            }).forResult();
                            links = result.links || [];
                        }
                        links.sort((a, b) => a - b);
                        if (links.includes(1) && player.countCards("he") && game.hasPlayer(current => current != player)) {
                            const targetResult = await player.chooseTarget("轸失：选择一名其他角色", true, lib.filter.notMe).set("ai", target => get.attitude(_status.event.player, target)).forResult();
                            if (targetResult.bool && targetResult.targets?.[0] && player.countCards("he")) {
                                const target = targetResult.targets[0];
                                const cardResult = await player.chooseCard(`轸失：交给${get.translation(target)}任意张牌`, [1, Infinity], "he", true).set("target", target).set("ai", card => {
                                    const player = _status.event.player;
                                    const target = _status.event.target;
                                    return get.attitude(player, target) > 0 ? 6 - get.value(card) : 0;
                                }).forResult();
                                if (cardResult.bool && cardResult.cards?.length) {
                                    await player.give(cardResult.cards, target);
                                }
                            }
                        }
                        if (links.includes(2)) {
                            for (let i = 0; i < num; i++) {
                                if (!player.countCards("h")) {
                                    break;
                                }
                                const targets = game.filterPlayer(current => current != player && current.group != player.group && current.countCards("h"));
                                if (!targets.length) {
                                    break;
                                }
                                const result = await player.chooseTarget(`轸失：选择不同势力角色拼点（${i + 1}/${num}）`, true, (card, player, target) => {
                                    return target != player && target.group != player.group && target.countCards("h");
                                }).set("ai", target => -get.attitude(_status.event.player, target)).forResult();
                                if (!result.bool || !result.targets?.[0]) {
                                    break;
                                }
                                await player.chooseToCompare(result.targets[0]);
                            }
                        }
                        if (links.includes(3)) {
                            let maxHand = 0;
                            game.filterPlayer(current => {
                                maxHand = Math.max(maxHand, current.countCards("h"));
                            });
                            const targets = game.filterPlayer(current => current.countCards("h") == maxHand && current.hasUseTarget({ name: "qichen_yiyi", isCard: true }, false)).sortBySeat(player);
                            for (const target of targets) {
                                await target.useCard({ name: "qichen_yiyi", isCard: true }, target, false);
                            }
                        }
                    } finally {
                        delete player.storage.qichen_zhenshi_busy;
                    }
                },
                group: "qichen_zhenshi_reset",
                "skill_id": "qichen_zhenshi",
                "_priority": 0,
            },
            qichen_zhenshi_reset: {
                trigger: {
                    global: "roundStart",
                },
                silent: true,
                charlotte: true,
                forced: true,
                popup: false,
                content(event, trigger, player) {
                    player.storage.qichen_zhenshi_round = 0;
                },
                "skill_id": "qichen_zhenshi_reset",
                sub: true,
                sourceSkill: "qichen_zhenshi",
                "_priority": 20,
            },
            qichen_zhuojie: {
                locked: true,
                mark: true,
                marktext: "斮",
                intro: {
                    content(storage, player) {
                        const t = player.storage.qichen_zhuojie_turn;
                        const selfLost =
                            t?.selfLost ||
                            player.getHistory("lose", evt => (evt.cards && evt.cards.length) || (evt.cards2 && evt.cards2.length)).length > 0
                                ? "已失去过牌"
                                : "未失去过牌";
                        const allies =
                            Array.isArray(t?.allyContributors) && t.allyContributors.length
                                ? t.allyContributors.map(p => get.translation(p)).join("、")
                                : "无";
                        const n = Array.isArray(t?.allyDiscardCards) ? t.allyDiscardCards.filter(c => c && get.position(c, true) == "d").length : 0;
                        return `本回合状态：${selfLost}<br>同势力其他角色因弃置入弃牌堆（已记录张数）：${n}<br>涉及角色：${allies}`;
                    },
                },
                trigger: {
                    global: "phaseAfter",
                },
                forced: true,
                init(player) {
                    player.storage.qichen_zhuojie_turn = {
                        allyDiscardCards: [],
                        allyContributors: [],
                        selfLost: false,
                    };
                },
                group: ["qichen_zhuojie_track", "qichen_zhuojie_reset"],
                filter(event, player) {
                    if (!player.isIn()) {
                        return false;
                    }
                    const t = player.storage.qichen_zhuojie_turn;
                    if (!t?.selfLost) {
                        return false;
                    }
                    const turnOwner = event.player;
                    return !!(turnOwner && turnOwner.isIn());
                },
                gainAllyDiscardsThisTurn(player) {
                    const t = player.storage.qichen_zhuojie_turn;
                    const raw = Array.isArray(t?.allyDiscardCards) ? t.allyDiscardCards : [];
                    const seen = new Set();
                    return raw.filter(card => {
                        if (!card || get.position(card, true) != "d") {
                            return false;
                        }
                        const id = card.cardid ?? card._cardid;
                        if (id == null || seen.has(id)) {
                            return false;
                        }
                        seen.add(id);
                        return true;
                    });
                },
                async content(event, trigger, player) {
                    player.logSkill("qichen_zhuojie");
                    const gains = lib.skill.qichen_zhuojie.gainAllyDiscardsThisTurn(player);
                    if (gains.length) {
                        await player.gain(gains, "gain2");
                    }
                    let maxHand = 0;
                    game.filterPlayer(current => {
                        maxHand = Math.max(maxHand, current.countCards("h"));
                    });
                    const tops = game.filterPlayer(current => current.countCards("h") == maxHand);
                    if (tops.length == 1 && tops[0].group != player.group) {
                        await player.changeGroup(tops[0].group);
                    }
                },
                "skill_id": "qichen_zhuojie",
                "_priority": 0,
            },
            qichen_zhuojie_track: {
                trigger: {
                    global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
                },
                silent: true,
                charlotte: true,
                forced: true,
                popup: false,
                filter(event, player) {
                    return !!_status.currentPhase;
                },
                content(event, trigger, player) {
                    const t = player.storage.qichen_zhuojie_turn ??= {
                        allyDiscardCards: [],
                        allyContributors: [],
                        selfLost: false,
                    };
                    const addAllyDiscards = (src, cardList) => {
                        if (!src || src === player || src.group !== player.group) {
                            return;
                        }
                        const pile = (cardList || []).filter(c => c && get.position(c, true) == "d");
                        if (!pile.length) {
                            return;
                        }
                        for (const c of pile) {
                            if (!t.allyDiscardCards.includes(c)) {
                                t.allyDiscardCards.push(c);
                            }
                        }
                        if (!t.allyContributors.includes(src)) {
                            t.allyContributors.push(src);
                        }
                    };
                    if (trigger.name == "loseAsync" || trigger.name == "loseAsyncAfter") {
                        if (typeof trigger.getl == "function") {
                            for (const cur of game.filterPlayer()) {
                                const lost = trigger.getl(cur)?.cards2;
                                if (!lost?.length) {
                                    continue;
                                }
                                if (cur === player) {
                                    t.selfLost = true;
                                } else {
                                    addAllyDiscards(cur, lost);
                                }
                            }
                        }
                        player.markSkill("qichen_zhuojie");
                        return;
                    }
                    if (trigger.name == "cardsDiscard" || trigger.name == "cardsDiscardAfter") {
                        const src = trigger.player || trigger.getParent?.()?.player || trigger.discarder || trigger.source;
                        const cdCards = [].concat(trigger.cards || []).concat(trigger.cards2 || []);
                        if (src === player && cdCards.filter(Boolean).length) {
                            t.selfLost = true;
                        }
                        addAllyDiscards(src, cdCards);
                        player.markSkill("qichen_zhuojie");
                        return;
                    }
                    const lostPlayer = trigger.player;
                    const cards = [].concat(trigger.cards || []).concat(trigger.cards2 || []);
                    if (lostPlayer === player && cards.filter(Boolean).length) {
                        t.selfLost = true;
                    }
                    if (
                        lostPlayer &&
                        lostPlayer !== player &&
                        lostPlayer.group === player.group &&
                        trigger.type == "discard" &&
                        trigger.position === ui.discardPile
                    ) {
                        addAllyDiscards(lostPlayer, cards);
                    }
                    player.markSkill("qichen_zhuojie");
                },
                "skill_id": "qichen_zhuojie_track",
                sub: true,
                sourceSkill: "qichen_zhuojie",
                "_priority": 0,
            },
            qichen_zhuojie_reset: {
                trigger: {
                    global: "phaseBegin",
                },
                silent: true,
                charlotte: true,
                forced: true,
                popup: false,
                content(event, trigger, player) {
                    player.storage.qichen_zhuojie_turn = {
                        allyDiscardCards: [],
                        allyContributors: [],
                        selfLost: false,
                    };
                    player.markSkill("qichen_zhuojie");
                },
                "skill_id": "qichen_zhuojie_reset",
                sub: true,
                sourceSkill: "qichen_zhuojie",
                "_priority": 20,
            },

            mangxian: {
                trigger: {
                    target: "useCardToTargeted",
                    player: "useCardToPlayered",
                },
                direct: true,
                filter(event, player, name) {
                    const card = event.card;
                    if (!card) return false;
                    if (get.tag(card, "damage") !== true && !get.is.damageCard?.(card)) return false;
                    if (name == "useCardToTargeted") {
                        // target 钩子本身就代表「你成为目标」
                        return true;
                    }
                    // useCardToPlayered
                    return event.player === player && event.target && event.target.isIn();
                },
                async content(event, trigger, player) {
                    const card = trigger.card;
                    const useEvent = trigger.getParent?.("useCard");
                    const excludeTarget = (t) => {
                        if (useEvent && Array.isArray(useEvent.excluded)) {
                            if (!useEvent.excluded.includes(t)) useEvent.excluded.push(t);
                            return true;
                        }
                        if (Array.isArray(trigger.excluded)) {
                            if (!trigger.excluded.includes(t)) trigger.excluded.push(t);
                            return true;
                        }
                        return false;
                    };

                    // A) 你成为目标：你可以（使用装备 / 横置自己）令此牌对你无效，然后你摸一张牌
                    if (event.triggername == "useCardToTargeted") {
                        const acting = player;
                        const canLink = acting.isIn() && !acting.isLinked?.();
                        const canUseEquip =
                            acting.countCards("hs", (c) => get.type(c, null, false) == "equip" && acting.canEquip(c, true)) > 0;
                        if (!canLink && !canUseEquip) return;
                        const fire = await acting
                            .chooseBool(`〖莽陷〗：是否发动？（令${get.translation(card)}对你无效并摸一张牌）`)
                            .set("ai", () => false)
                            .forResult();
                        if (!fire.bool) return;
                        const choiceList = [];
                        if (canUseEquip) choiceList.push("使用一张装备牌");
                        if (canLink) choiceList.push("横置武将牌");
                        const choice = await acting
                            .chooseControl(choiceList)
                            .set("prompt", `〖莽陷〗：请选择一项，令${get.translation(card)}对你无效`)
                            .set("ai", () => (canUseEquip ? "使用一张装备牌" : "横置武将牌"))
                            .forResult();
                        let done = false;
                        if (choice.control == "使用一张装备牌") {
                            const r = await acting
                                .chooseCard("hs", "〖莽陷〗：使用一张装备牌", (c) => {
                                    const p = get.player();
                                    return get.type(c, null, false) == "equip" && p.canEquip(c, true);
                                })
                                .set("ai", (c) => 7 - get.value(c))
                                .forResult();
                            if (r.bool && r.cards?.length) {
                                await acting.equip(r.cards[0]);
                                done = true;
                            }
                        } else if (choice.control == "横置武将牌") {
                            await acting.link(true);
                            done = true;
                        }
                        if (!done) return;
                        if (!excludeTarget(player)) return;
                        await player.draw();
                        return;
                    }

                    // B) 你指定目标：由你决定是否发动并为其选择一项，其弃置装备/横置，令此牌对其无效，然后你摸一张牌
                    const target = trigger.target;
                    if (!target || !target.isIn()) return;
                    const canLink = target.isIn() && !target.isLinked?.();
                    const canDiscardEquip =
                        target.countCards("he", (c) => get.type(c, null, false) == "equip" && lib.filter.cardDiscardable(c, target, "mangxian")) > 0;
                    if (!canLink && !canDiscardEquip) return;
                    const fire = await player
                        .chooseBool(
                            `〖莽陷〗：是否发动？（为${get.translation(target)}选择一项，令${get.translation(card)}对其无效，然后你摸一张牌）`
                        )
                        .set("ai", () => false)
                        .forResult();
                    if (!fire.bool) return;
                    const choiceList = [];
                    if (canDiscardEquip) choiceList.push("弃置一张装备牌");
                    if (canLink) choiceList.push("横置武将牌");
                    const choice = await player
                        .chooseControl(choiceList)
                        .set(
                            "prompt",
                            `〖莽陷〗：请为${get.translation(target)}选择一项，令${get.translation(card)}对其无效`
                        )
                        .set("ai", () => (canDiscardEquip ? "弃置一张装备牌" : "横置武将牌"))
                        .forResult();
                    let done = false;
                    if (choice.control == "弃置一张装备牌") {
                        const r = await target
                            .chooseToDiscard(
                                1,
                                "he",
                                (c) => get.type(c, null, false) == "equip" && lib.filter.cardDiscardable(c, target, "mangxian"),
                                true
                            )
                            .set("prompt", "〖莽陷〗：弃置一张装备牌")
                            .forResult();
                        done = !!r.bool;
                    } else if (choice.control == "横置武将牌") {
                        await target.link(true);
                        done = true;
                    }
                    if (!done) return;
                    if (!excludeTarget(target)) return;
                    await player.draw();
                },
                group: "mangxian_state",
                "skill_id": "mangxian",
                "_priority": 0,
            },
            mangxian_state: {
                trigger: {
                    player: ["linkAfter", "equipAfter"],
                },
                forced: true,
                filter(event, player) {
                    if (!player.isIn()) return false;
                    if (event.name === "linkAfter") return player.isLinked();
                    return true;
                },
                async content(event, trigger, player) {
                    await player.changeHujia(1);
                },
                "skill_id": "mangxian_state",
                sub: true,
                sourceSkill: "mangxian",
                "_priority": 0,
            },
            danshi: {
                trigger: {
                    player: "useCard2",
                },
                direct: true,
                filter(event, player) {
                    if (!danshi_isCard(event.card, player)) return false;
                    if (danshi_limit(player) <= danshi_used(player)) return false;
                    return danshi_options(event, player).length > 0;
                },
                async content(_event, trigger, player) {
                    const options = danshi_options(trigger, player);
                    if (!options.length) return;
                    options.push("cancel2");
                    const result = await player
                        .chooseControl(options)
                        .set("prompt", get.prompt("danshi"))
                        .set("prompt2", `令${get.translation(trigger.card)}不计入次数，或为其额外指定任意名角色为目标`)
                        .set("ai", () => {
                            const controls = get.event().controls;
                            if (controls.includes("额外指定目标")) return "额外指定目标";
                            if (controls.includes("不计入次数")) return "不计入次数";
                            return "cancel2";
                        })
                        .forResult();
                    if (!result?.control || result.control === "cancel2") return;
                    player.logSkill("danshi");
                    danshi_record(player);
                    if (result.control === "不计入次数") {
                        danshi_ignoreCount(trigger, player);
                        return;
                    }
                    const targets = trigger.targets || [];
                    const addResult = await player
                        .chooseTarget({
                            prompt: `啖识：为${get.translation(trigger.card)}额外指定任意名角色`,
                            selectTarget: [1, Infinity],
                            forced: true,
                            filterTarget(_card, player, target) {
                                return danshi_canAddTarget(get.event().cardx, player, target, get.event().targets);
                            },
                            ai(target) {
                                return get.effect(target, get.event().cardx, get.player(), get.player());
                            },
                        })
                        .set("cardx", trigger.card)
                        .set("targets", targets)
                        .forResult();
                    if (!addResult?.bool || !addResult.targets?.length) return;
                    player.line(addResult.targets);
                    trigger.targets.addArray(addResult.targets);
                    game.log(addResult.targets, "成为", trigger.card, "的额外目标");
                },
                subSkill: {
                    used: {
                        charlotte: true,
                        mark: true,
                        marktext: "识",
                        intro: {
                            content(_storage, player) {
                                return `本回合已发动${danshi_used(player)}次，当前上限${danshi_limit(player)}次`;
                            },
                        },
                        onremove(player) {
                            delete player.storage.danshi_used_count;
                        },
                        sub: true,
                        sourceSkill: "danshi",
                    },
                },
                "skill_id": "danshi",
                "_priority": 0,
            },
            leilu: {
                locked: true,
                mark: true,
                marktext: "禄",
                group: "leilu_grow",
                intro: {
                    content(storage, player) {
                        return getLeiluMarkIntro(storage, player);
                    },
                },
                init(player) {
                    if (!Array.isArray(player.storage.leilu_nums) || player.storage.leilu_nums.length < 3) {
                        player.storage.leilu_nums = [1, 1, 1, 2];
                    } else if (player.storage.leilu_nums.length === 3) {
                        player.storage.leilu_nums.push(2);
                    }
                },
                /** 与你自己的 useCard 统计一致：不计入当前正在结算的这张；与 ol 系技能 countUsed(null,true) 对齐 */
                withinFirstXUses(player) {
                    if (!player?.hasSkill?.("leilu")) return false;
                    if (_status.currentPhase !== player) return false;
                    const nums = player.storage.leilu_nums || [1, 1, 1, 2];
                    const quota = typeof nums[3] == "number" ? nums[3] : 2;
                    return player.countUsed(null, true) < quota;
                },
                isUnlimitedCard(card, player) {
                    if (!card) return false;
                    if (["sha", "tao", "jiu"].includes(card.name)) return true;
                    return get.type(card, null, false) == "trick" && get.type2(card, player) == "trick";
                },
                isLoseHpFilterCard(card, player) {
                    if (!card) return false;
                    if (get.type(card, null, false) === "basic") return true;
                    return get.type(card, null, false) === "trick" && get.type2(card, player) === "trick";
                },
                mod: {
                    cardUsable(card, player) {
                        if (!player?.hasSkill?.("leilu")) return;
                        if (!lib.skill.leilu.withinFirstXUses(player)) return;
                        return Infinity;
                    },
                    playerEnabled(card, player, target) {
                        if (!player?.hasSkill?.("leilu")) return;
                        if (!lib.skill.leilu.withinFirstXUses(player)) return;
                        if (["tao", "jiu", "wuzhong"].includes(card?.name)) return true;
                    },
                    targetEnabled(card, player, target) {
                        if (!player?.hasSkill?.("leilu")) return;
                        if (!lib.skill.leilu.withinFirstXUses(player)) return;
                        if (["tao", "jiu", "wuzhong"].includes(card?.name)) return true;
                    },
                    targetInRange(card, player, target) {
                        if (!player?.hasSkill?.("leilu")) return;
                        if (!lib.skill.leilu.withinFirstXUses(player)) return;
                        if (lib.skill.leilu.isUnlimitedCard(card, player)) return true;
                    },
                    selectTarget(card, player, range) {
                        if (!player?.hasSkill?.("leilu")) return;
                        if (!lib.skill.leilu.withinFirstXUses(player)) return;
                        if (!lib.skill.leilu.isUnlimitedCard(card, player)) return;
                        if (!Array.isArray(range)) return;
                        if (typeof range[0] == "number" && range[0] < 1) range[0] = 1;
                        range[1] = Infinity;
                    },
                },
                trigger: {
                    player: "useCardToPlayered",
                },
                forced: true,
                filter(event, player) {
                    const card = event.card;
                    if (!card) return false;
                    if (!lib.skill.leilu.isLoseHpFilterCard(card, player)) return false;
                    const useEvent = event.getParent?.("useCard");
                    if (!useEvent || !Array.isArray(useEvent.targets) || !useEvent.targets.length) return false;
                    if (event.target !== useEvent.targets[0]) return false;
                    const nums = player.storage.leilu_nums || [1, 1, 1, 2];
                    const sameNameCount = player.getHistory("useCard", evt => evt.card?.name == card.name).length;
                    const targetCount = useEvent.targets.length;
                    const hasFarTarget = useEvent.targets.some(target => target && target.isIn() && get.distance(player, target) > nums[2]);
                    return sameNameCount > nums[0] || targetCount > nums[1] || hasFarTarget;
                },
                async content(event, trigger, player) {
                    const card = trigger.card;
                    const useEvent = trigger.getParent?.("useCard");
                    const nums = player.storage.leilu_nums || [1, 1, 1, 2];
                    const sameNameCount = player.getHistory("useCard", (evt) => evt.card?.name == card.name).length;
                    const targetCount = useEvent?.targets?.length ?? 0;
                    const hasFarTarget =
                        Array.isArray(useEvent?.targets) &&
                        useEvent.targets.some(
                            (t) => t && t.isIn() && get.distance(player, t) > nums[2]
                        );
                    const bits = [];
                    if (sameNameCount > nums[0]) {
                        bits.push(`本回合同名牌已使用${sameNameCount}次，大于[${nums[0]}]`);
                    }
                    if (targetCount > nums[1]) {
                        bits.push(`目标数${targetCount}，大于[${nums[1]}]`);
                    }
                    if (hasFarTarget) {
                        bits.push(`目标中有距离大于[${nums[2]}]的角色`);
                    }
                    player.logSkill("leilu");
                    if (bits.length) {
                        game.log(player, "〖累禄〗：" + bits.join("；"));
                    }
                    await player.loseHp(1);
                },
                subSkill: {
                    grow: {
                        trigger: {
                            player: "loseHpEnd",
                        },
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            return player.isIn() && (event.num || 0) > 0;
                        },
                        async content(event, trigger, player) {
                            const x = Math.max(0, player.getDamagedHp?.() ?? player.maxHp - player.hp);
                            if (x < 1) {
                                return;
                            }
                            const nums = player.storage.leilu_nums || [1, 1, 1, 2];
                            while (nums.length < 4) nums.push(2);
                            if (x >= 4) {
                                for (let i = 0; i < 4; i++) {
                                    nums[i]++;
                                }
                                player.storage.leilu_nums = nums;
                                player.markSkill("leilu");
                                return;
                            }
                            const opts = [
                                "同一牌名使用次数阈值+1",
                                "目标数阈值+1",
                                "距离阈值+1",
                                "出牌无限制次数+1",
                            ];
                            const linkToIdx = new Map([
                                [opts[0], 0],
                                [opts[1], 1],
                                [opts[2], 2],
                                [opts[3], 3],
                            ]);
                            let remain = x;
                            while (remain > 0) {
                                const n = Math.min(remain, 4);
                                const res = await player
                                    .chooseButton([n, n], true, [
                                        `###累禄###<div class="text center">选择${get.cnNumber(n)}项，令对应[]数值+1</div>`,
                                        [opts, "tdnodes"],
                                        "hidden",
                                    ])
                                    .set("filterOk", () => (ui.selected.buttons?.length || 0) === n)
                                    .set("ai", (button) => 1 + 0.15 * (3 - (linkToIdx.get(button.link) ?? 0)))
                                    .forResult();
                                if (!res?.bool || !Array.isArray(res.links)) {
                                    return;
                                }
                                for (const link of res.links) {
                                    const idx = linkToIdx.get(link);
                                    if (idx !== void 0) {
                                        nums[idx]++;
                                    }
                                }
                                player.storage.leilu_nums = nums;
                                player.markSkill("leilu");
                                remain -= n;
                            }
                        },
                        "skill_id": "leilu_grow",
                        sub: true,
                        sourceSkill: "leilu",
                        "_priority": 0,
                    },
                },
                "skill_id": "leilu",
                "_priority": 0,
            },
            kuaiyong: {
                locked: true,
                init(player) {
                    player.storage.kuaiyong_use_discard_count = {};
                },
                group: ["kuaiyong_count", "kuaiyong_reset"],
                subSkill: {
                    count: {
                        trigger: {
                            global: "cardsDiscardAfter",
                        },
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            const evtx = event.getParent?.();
                            if (!evtx || evtx.name !== "orderingDiscard") return false;
                            const evt2 = evtx.relatedEvent || evtx.getParent?.();
                            if (!evt2 || evt2.name !== "useCard") return false;
                            return event.cards?.filterInD("d").length > 0;
                        },
                        async content(event, trigger, player) {
                            const edible = new Set(["jiu", "tao", "wugu", "shunshou", "taoyuan", ...(player.storage.pingpo_edible_round ?? [])]);
                            const cards = trigger.cards.filterInD("d");
                            if (typeof player.storage.kuaiyong_use_discard_count !== "object" || !player.storage.kuaiyong_use_discard_count) {
                                player.storage.kuaiyong_use_discard_count = {};
                            }
                            const counter = player.storage.kuaiyong_use_discard_count;
                            for (const card of cards) {
                                const name = card.name;
                                counter[name] = (counter[name] || 0) + 1;
                                const idx = counter[name];
                                if (edible.has(card.name) && idx == 1) {
                                    await player.gain(card, "gain2");
                                } else if (!edible.has(card.name) && idx > 1) {
                                    player.logSkill("kuaiyong");
                                    game.log(
                                        player,
                                        `〖脍庸〗：${get.translation(card.name)}非可食用牌，且为本回合该牌名第${idx}次因使用进入弃牌堆，失去1点体力`
                                    );
                                    await player.loseHp(1);
                                }
                            }
                        },
                        "skill_id": "kuaiyong_count",
                        sub: true,
                        sourceSkill: "kuaiyong",
                        "_priority": 0,
                    },
                    reset: {
                        trigger: {
                            global: "phaseBegin",
                        },
                        forced: true,
                        popup: false,
                        silent: true,
                        charlotte: true,
                        content(event, trigger, player) {
                            player.storage.kuaiyong_use_discard_count = {};
                        },
                        "skill_id": "kuaiyong_reset",
                        sub: true,
                        sourceSkill: "kuaiyong",
                        "_priority": 20,
                    },
                },
                "skill_id": "kuaiyong",
                "_priority": 0,
            },

            qichen_fuhun: {
                locked: true,
                group: ["qichen_fuhun_dmg", "qichen_fuhun_end"],
                subSkill: {
                    dmg: {
                        trigger: { player: "damageBefore" },
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            return player.isIn() && player.hujia > 0;
                        },
                        async content(event, trigger, player) {
                            player.logSkill("qichen_fuhun");
                            const n = player.hujia;
                            player.storage.qichen_fuhun_n = n;
                            await player.draw(n);
                            await player.changeHujia(-n);
                        },
                        "skill_id": "qichen_fuhun_dmg",
                        sub: true,
                        sourceSkill: "qichen_fuhun",
                        "_priority": 0,
                    },
                    end: {
                        trigger: { player: "damageEnd" },
                        forced: true,
                        popup: false,
                        filter(event, player) {
                            return player.isIn();
                        },
                        async content(event, trigger, player) {
                            const hujiaCount = player.storage.qichen_fuhun_n ?? 0;
                            delete player.storage.qichen_fuhun_n;
                            const isNature = !!trigger.nature;
                            if (isNature && trigger.num > 0) {
                                player.logSkill("qichen_fuhun");
                                await player
                                    .chooseToDiscard(trigger.num, "he", true)
                                    .set("prompt", "〖伏昏〗：弃置" + trigger.num + "张牌")
                                    .forResult();
                                await player.chooseUseTarget(
                                    { name: "sha", nature: trigger.nature, isCard: true },
                                    true,
                                    false
                                );
                            }
                            if (isNature && hujiaCount > 0) {
                                player.popup("乘势", "fire");
                                const source = trigger.source;
                                const X = player.getCards("e").length;
                                if (source && source.isIn() && X > 0) {
                                    await source
                                        .chooseToDiscard(X, "he", true)
                                        .set("prompt", "〖伏昏·乘势〗：弃置" + X + "张牌")
                                        .forResult();
                                }
                                const equips = player.getCards("e");
                                if (equips.length) {
                                    await player.gain(equips, "gain2");
                                }
                            }
                        },
                        "skill_id": "qichen_fuhun_end",
                        sub: true,
                        sourceSkill: "qichen_fuhun",
                        "_priority": 0,
                    },
                },
                "skill_id": "qichen_fuhun",
                "_priority": 0,
            },
            jizao: {
                locked: true,
                init(player) {
                    player.storage.jizao_shown = [];
                    player.storage.jizao_entered_discard = [];
                },
                group: ["jizao_track", "jizao_discard", "jizao_show", "jizao_clear"],
                subSkill: {
                    track: {
                        trigger: {
                            global: "showCards",
                        },
                        forced: true,
                        popup: false,
                        charlotte: true,
                        filter(event) {
                            game.log("【嫉躁-track filter 进入】", "event.name:", event.name, "cards长度:", event.cards?.length ?? "无");
                            const result = (event.cards?.length ?? 0) > 0;
                            game.log("【嫉躁-track filter 返回】", result, "cards:", event.cards);
                            return result;
                        },
                        content(event, trigger, player) {
                            game.log(player, "【嫉躁-track content 进入】", "trigger.name:", trigger?.name, "trigger.cards:", trigger?.cards, "event.name:", event?.name, "event.cards:", event?.cards);
                            jizao_markShown(player, trigger.cards);
                            game.log(player, "【嫉躁-track content 完成】");
                        },
                        "skill_id": "jizao_track",
                        sub: true,
                        sourceSkill: "jizao",
                        "_priority": 0,
                    },
                    discard: {
                        trigger: {
                            global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter", "loseToDiscardpile"],
                        },
                        direct: true,
                        filter(event, player) {
                            game.log(player, "【嫉躁-discard filter 进入】", "事件:", event.name);
                            if (player.isDisabledJudge()) {
                                game.log(player, "【嫉躁-discard filter】", "isDisabledJudge=true 跳过");
                                return false;
                            }
                            const discarded = jizao_getDiscarded(event);
                            const shown = player.storage.jizao_shown ?? [];
                            const matched = discarded.filter(c => jizao_wasShown(player, c) && !player.storage.jizao_entered_discard?.includes(c.cardid));
                            game.log(player, "【嫉躁-discard filter 结果】", "jizao_shown:", shown.slice(), "弃牌:", discarded.map(c => c.cardid), "命中:", matched.map(c => c.cardid), "返回:", matched.length > 0);
                            return matched.length > 0;
                        },
                        async content(event, trigger, player) {
                            const cards = jizao_getDiscarded(trigger).filter(
                                (card) =>
                                    jizao_wasShown(player, card) &&
                                    !player.storage.jizao_entered_discard.includes(card.cardid)
                            );
                            game.log(player, "【嫉躁-discard content 进入】", "待处理牌:", cards.map(c => c.cardid));
                            for (const card of cards) {
                                if (!player.isIn() || player.isDisabledJudge()) {
                                    game.log(player, "【嫉躁-discard content】", "中断：player不在场或isDisabledJudge");
                                    break;
                                }
                                player.storage.jizao_entered_discard.push(card.cardid);
                                const result = await player
                                    .chooseBool(get.prompt("jizao"), `是否用${get.translation(card)}蓄谋？`)
                                    .set("ai", () => true)
                                    .forResult();
                                game.log(player, "【嫉躁-discard content】", "chooseBool:", result?.bool, "牌位置:", get.position(card, true));
                                if (!result?.bool || get.position(card, true) !== "d") {
                                    continue;
                                }
                                player.logSkill("jizao");
                                player.$gain2(card, false);
                                await game.delayx();
                                await player.addJudge({ name: "xumou_jsrg" }, [card]);
                            }
                        },
                        "skill_id": "jizao_discard",
                        sub: true,
                        sourceSkill: "jizao",
                        "_priority": 0,
                    },
                    show: {
                        trigger: {
                            player: ["shaMiss", "eventNeutralized"],
                        },
                        direct: true,
                        filter(event, player, name) {
                            if (name == "shaMiss") {
                                return event.type == "card" && event.player === player;
                            }
                            if (event.type != "card" && event.name != "_wuxie") {
                                return false;
                            }
                            const neutralizeEvent = event._neutralize_event;
                            if (!neutralizeEvent || neutralizeEvent.type != "card") return false;
                            return neutralizeEvent.player === player;
                        },
                        async content(event, trigger, player) {
                            if (!player.countCards("h")) {
                                return;
                            }
                            const result = await player
                                .chooseCard("h", true, 1)
                                .set("prompt", get.prompt("jizao"))
                                .set("ai", (card) => 6 - get.value(card))
                                .forResult();
                            if (!result?.bool || !result.cards?.length) {
                                return;
                            }
                            player.logSkill("jizao");
                            // showCards 前就同步写入，不依赖 track 子技能的异步触发时序
                            jizao_markShown(player, result.cards);
                            await player.showCards(result.cards, get.translation(player) + "发动了【嫉躁】");
                            // 展示完毕后检查是否已在弃牌堆（覆盖"cardsDiscard 早于 showCards"的时序场景）
                            for (const card of result.cards) {
                                if (get.position(card, true) !== "d") continue;
                                if (player.storage.jizao_entered_discard?.includes(card.cardid)) continue;
                                if (!player.isIn() || player.isDisabledJudge()) break;
                                player.storage.jizao_entered_discard.push(card.cardid);
                                const choice = await player
                                    .chooseBool(get.prompt("jizao"), `是否用${get.translation(card)}蓄谋？`)
                                    .set("ai", () => true)
                                    .forResult();
                                if (!choice?.bool || get.position(card, true) !== "d") continue;
                                player.$gain2(card, false);
                                await game.delayx();
                                await player.addJudge({ name: "xumou_jsrg" }, [card]);
                            }
                        },
                        "skill_id": "jizao_show",
                        sub: true,
                        sourceSkill: "jizao",
                        "_priority": 0,
                    },
                    clear: {
                        trigger: {
                            global: "roundStart",
                        },
                        forced: true,
                        popup: false,
                        charlotte: true,
                        content(event, trigger, player) {
                            player.storage.jizao_shown = [];
                            player.storage.jizao_entered_discard = [];
                        },
                        "skill_id": "jizao_clear",
                        sub: true,
                        sourceSkill: "jizao",
                        "_priority": 0,
                    },
                },
                "skill_id": "jizao",
                "_priority": 0,
            },
            fuyi: {
                enable: "phaseUse",
                filter(event, player) {
                    if (!player.countCards("h")) {
                        return false;
                    }
                    return game.hasPlayer((target) => target !== player && fuyi_zoneCount(target) > 0);
                },
                async content(event, trigger, player) {
                    const firstResult = await player
                        .chooseTarget(get.prompt("fuyi"), "选择一名有手牌的角色", true, (card, p, target) => target.countCards("h") > 0)
                        .set("ai", (target) => get.attitude(player, target))
                        .forResult();
                    if (!firstResult?.bool || !firstResult.targets?.length) {
                        return;
                    }
                    const first = firstResult.targets[0];
                    const firstCardResult = await first
                        .chooseCard("h", true, 1)
                        .set("prompt", "浮易：展示一张手牌")
                        .set("ai", (card) => 6 - get.value(card))
                        .forResult();
                    if (!firstCardResult?.bool || !firstCardResult.cards?.length) {
                        return;
                    }
                    const playerCardResult = await player
                        .chooseCard("h", true, 1)
                        .set("prompt", "浮易：展示一张手牌")
                        .set("ai", (card) => 6 - get.value(card))
                        .forResult();
                    if (!playerCardResult?.bool || !playerCardResult.cards?.length) {
                        return;
                    }
                    const thirdResult = await player
                        .chooseTarget(get.prompt("fuyi"), "选择另一名区域内有牌的角色", true, (card, p, target) => {
                            return target !== p && target !== first && fuyi_zoneCount(target) > 0;
                        })
                        .set("ai", (target) => get.attitude(player, target))
                        .forResult();
                    if (!thirdResult?.bool || !thirdResult.targets?.length) {
                        return;
                    }
                    const third = thirdResult.targets[0];
                    const thirdCardResult = await player
                        .choosePlayerCard(third, "hej", true, 1)
                        .set("prompt", `浮易：展示${get.translation(third)}区域内的一张牌`)
                        .set("ai", (button) => 6 - get.value(button.link))
                        .forResult();
                    if (!thirdCardResult?.bool || !thirdCardResult.cards?.length) {
                        return;
                    }
                    player.logSkill("fuyi", [first, third]);
                    const shown = [
                        { owner: first, card: firstCardResult.cards[0] },
                        { owner: player, card: playerCardResult.cards[0] },
                        { owner: third, card: thirdCardResult.cards[0] },
                    ];
                    await first.showCards(firstCardResult.cards, get.translation(first) + "展示了手牌");
                    await player.showCards(playerCardResult.cards, get.translation(player) + "展示了手牌");
                    await third.showCards(thirdCardResult.cards, get.translation(third) + "展示了牌");
                    const colors = shown.map((entry) => get.color(entry.card));
                    const allSame = colors.every((color) => color === colors[0]);
                    if (allSame) {
                        if (player.countCards("h")) {
                            await player.showHandcards(get.translation(player) + "发动了【浮易】");
                        }
                        const toGain = shown.filter((entry) => entry.owner !== player).map((entry) => entry.card);
                        if (toGain.length) {
                            await player.gain(toGain, "gain2");
                        }
                        return;
                    }
                    const shownThisTurn = game.filterPlayer(p => {
                        if (p === player) return false;
                        return game.getGlobalHistory("everything", evt =>
                            evt.name === "showCards" && evt.player === p && evt.cards?.length > 0
                        ).length > 0;
                    });
                    if (shownThisTurn.length) {
                        const swapResult = await player
                            .chooseTarget("浮易：选择一名本回合展示过牌的角色", true, (card, p, target) =>
                                shownThisTurn.includes(target)
                            )
                            .set("ai", target => get.attitude(player, target))
                            .forResult();
                        if (swapResult?.bool && swapResult.targets?.length) {
                            const swapTarget = swapResult.targets[0];
                            const zoneResult = await player
                                .chooseControl("手牌区", "装备区", "判定区")
                                .set("prompt", "浮易：选择交换的区域")
                                .set("ai", () => "手牌区")
                                .forResult();
                            const zone = { "手牌区": "h", "装备区": "e", "判定区": "j" }[zoneResult.control];
                            const playerCards = player.getCards(zone);
                            const targetCards = swapTarget.getCards(zone);
                            const playerGets = targetCards.length;
                            const playerGives = playerCards.length;
                            if (playerCards.length) await swapTarget.gain(playerCards, player, "give");
                            if (targetCards.length) await player.gain(targetCards, swapTarget, "give");
                            if (playerGets > playerGives) player.tempBanSkill("fuyi");
                        }
                    }
                },
                ai: {
                    order: 7,
                    result: {
                        player(player) {
                            if (!player.countCards("h")) {
                                return 0;
                            }
                            return game.hasPlayer((target) => target !== player && fuyi_zoneCount(target) > 0) ? 1 : 0;
                        },
                    },
                },
                "skill_id": "fuyi",
                "_priority": 0,
            },
            pingpo: {
                locked: true,
                mark: true,
                marktext: "迫",
                intro: {
                    content(storage, player) {
                        const edible = (player.storage.pingpo_edible_round ?? []).map(n => get.translation(n)).join("、") || "无";
                        const recast = (player.storage.pingpo_recast_names ?? []).map(n => get.translation(n)).join("、") || "无";
                        return `本轮额外视为可食用牌的牌名有：${edible}<br>本回合改变了使用方式的牌名有：${recast}`;
                    },
                },
                trigger: { player: ["loseHpAfter", "phaseUseBegin"] },
                forced: true,
                async content(event, trigger, player) {
                    const hardcodedEdible = new Set(["jiu", "tao", "wugu", "shunshou", "taoyuan"]);
                    const currentEdible = new Set([...hardcodedEdible, ...(player.storage.pingpo_edible_round ?? [])]);
                    const currentRecast = new Set(player.storage.pingpo_recast_names ?? []);
                    const allNames = lib.inpile.filter(name => {
                        const t = get.type(name), t2 = get.type2(name);
                        if (t !== "basic" && !(t === "trick" && t2 !== "delay_trick")) return false;
                        return !currentEdible.has(name) || !currentRecast.has(name);
                    });
                    const { links } = await player
                        .chooseButton(["评迫：声明一种牌名", [allNames, "vcard"]], true)
                        .set("ai", button => get.player().getUseValue({ name: button.link[2], isCard: true }))
                        .forResult();
                    const cardName = links[0][2];
                    const canOpt1 = !currentEdible.has(cardName);
                    const canOpt2 = !currentRecast.has(cardName);
                    const controls = [];
                    const choiceList = [];
                    if (canOpt1) { controls.push("选项一"); choiceList.push("该牌名本轮视为可食用牌"); }
                    if (canOpt2) { controls.push("选项二"); choiceList.push("该牌名本回合被使用时改为重铸并视为使用之"); }
                    if (canOpt1 && canOpt2) { controls.push("背水"); choiceList.push("背水：减1点体力上限，依次执行以上所有选项"); }
                    const { control } = await player
                        .chooseControl(controls)
                        .set("prompt", "评迫：选择一项")
                        .set("choiceList", choiceList)
                        .set("ai", () => controls[0])
                        .forResult();
                    game.log(player, "声明了", "#y" + get.translation(cardName), "，选择了", control);
                    if (control === "背水") {
                        await player.loseMaxHp();
                    }
                    if (control === "选项一" || control === "背水") {
                        if (!Array.isArray(player.storage.pingpo_edible_round)) {
                            player.storage.pingpo_edible_round = [];
                        }
                        player.storage.pingpo_edible_round.push(cardName);
                        player.markSkill("pingpo");
                    }
                    if (control === "选项二" || control === "背水") {
                        if (!Array.isArray(player.storage.pingpo_recast_names)) {
                            player.storage.pingpo_recast_names = [];
                        }
                        player.storage.pingpo_recast_names.push(cardName);
                        player.markSkill("pingpo");
                    }
                },
                group: ["pingpo_recast", "pingpo_clear_round", "pingpo_clear_phase"],
                subSkill: {
                    recast: {
                        charlotte: true,
                        trigger: { player: "useCardBefore" },
                        forced: true,
                        popup: false,
                        firstDo: true,
                        filter(event, player) {
                            const names = player.storage.pingpo_recast_names;
                            return Array.isArray(names) && names.includes(event.card?.name) && event.cards?.some(c => !c.isCard);
                        },
                        async content(event, trigger, player) {
                            const oldCard = trigger.card;
                            const realCards = trigger.cards.filter(c => !c.isCard);
                            if (realCards.length) await player.recast(realCards);
                            trigger.card = { name: oldCard.name, isCard: true };
                            if (oldCard.nature) trigger.card.nature = oldCard.nature;
                            trigger.cards = [];
                        },
                        sub: true,
                        sourceSkill: "pingpo",
                        "skill_id": "pingpo_recast",
                        "_priority": 0,
                    },
                    clear_round: {
                        charlotte: true,
                        trigger: { global: "roundStart" },
                        forced: true,
                        popup: false,
                        silent: true,
                        content(event, trigger, player) {
                            delete player.storage.pingpo_edible_round;
                            player.markSkill("pingpo");
                        },
                        sub: true,
                        sourceSkill: "pingpo",
                        "skill_id": "pingpo_clear_round",
                        "_priority": 0,
                    },
                    clear_phase: {
                        charlotte: true,
                        trigger: { global: "phaseAfter" },
                        forced: true,
                        popup: false,
                        silent: true,
                        content(event, trigger, player) {
                            delete player.storage.pingpo_recast_names;
                            player.markSkill("pingpo");
                        },
                        sub: true,
                        sourceSkill: "pingpo",
                        "skill_id": "pingpo_clear_phase",
                        "_priority": 0,
                    },
                },
                "skill_id": "pingpo",
                "_priority": 0,
            },
            tanqu: {
                trigger: {
                    global: "damageBegin1",
                },
                usable: 1,
                mark: true,
                marktext: "弹",
                intro: {
                    content(storage, player) {
                        const others = game.filterPlayer(p => p !== player && p.isIn());
                        if (!others.length) return "无其他角色";
                        const lines = others.map(p => {
                            let count = 0;
                            for (let i = p.actionHistory.length - 1; i >= 0; i--) {
                                count += p.actionHistory[i].sourceDamage.length;
                                if (p.actionHistory[i].isRound) break;
                            }
                            return get.translation(p) + "：" + count + "次";
                        });
                        return "本轮各角色造成伤害次数：\n" + lines.join("\n");
                    },
                },
                filter(event, player) {
                    const source = event.source;
                    if (!source || !source.isIn()) return false;
                    if (source === player) {
                        return player.countDiscardableCards(player, "he") > 0 && game.hasPlayer(target => target !== player);
                    }
                    return source.countCards("he") > 0 && game.hasPlayer(target => target !== player && target !== source);
                },
                async content(event, trigger, player) {
                    const source = trigger.source;
                    if (!source || !source.isIn()) return;
                    if (source === player) {
                        player.logSkill("tanqu");
                        const dr = await player.chooseToDiscard(1, "he", true).set("prompt", "弹曲：弃置一张牌").forResult();
                        if (!dr.bool) return;
                    } else {
                        const cr = await source.chooseCard("he", true, 1).set("prompt", "弹曲：交给" + get.translation(player) + "一张牌").forResult();
                        if (!cr.bool) return;
                        await source.give(cr.cards, player);
                        player.logSkill("tanqu", source);
                    }
                    const r2 = await player.chooseTarget("弹曲：选择一名除你外的角色代替伤害来源", true, (card, p, target) => target !== player && target !== trigger.source).set("ai", target => get.attitude(get.player(), target)).forResult();
                    if (r2.bool && r2.targets?.length) {
                        trigger.source = r2.targets[0];
                        game.log(player, "〖弹曲〗将伤害来源改为", r2.targets[0]);
                    }
                },
                group: ["tanqu_round_end", "tanqu_damage_mark"],
                subSkill: {
                    round_end: {
                        trigger: {
                            global: "roundEnd",
                        },
                        forced: true,
                        async content(event, trigger, player) {
                            const others = game.filterPlayer(p => p !== player && p.isIn());
                            if (!others.length) return;
                            let maxCount = 0;
                            for (const p of others) {
                                let c = 0;
                                for (let i = p.actionHistory.length - 1; i >= 0; i--) {
                                    c += p.actionHistory[i].sourceDamage.length;
                                    if (p.actionHistory[i].isRound) break;
                                }
                                if (c > maxCount) maxCount = c;
                            }
                            const topPlayers = others.filter(p => {
                                let c = 0;
                                for (let i = p.actionHistory.length - 1; i >= 0; i--) {
                                    c += p.actionHistory[i].sourceDamage.length;
                                    if (p.actionHistory[i].isRound) break;
                                }
                                return c === maxCount;
                            });
                            topPlayers.sortBySeat();
                            for (const target of topPlayers) {
                                if (!target.isIn()) continue;
                                const result = await target.chooseControl("调离并令弹曲玩家摸两张牌", "受到一点伤害")
                                    .set("prompt", "〖弹曲〗：你上轮造成" + maxCount + "次伤害（全场最多），请选择一项")
                                    .set("tanqu_owner", player)
                                    .set("ai", () => {
                                        const evt = _status.event;
                                        const owner = evt.tanqu_owner;
                                        return get.attitude(evt.player, owner) < 0 ? "受到一点伤害" : "调离并令弹曲玩家摸两张牌";
                                    })
                                    .forResult();
                                if (result.control === "调离并令弹曲玩家摸两张牌") {
                                    target.storage.tanqu_diaohan = game.roundNumber;
                                    target.addTempSkill("diaohulishan", function (event, player, name) {
                                        return name === "roundEnd" && game.roundNumber > player.storage.tanqu_diaohan;
                                    });
                                    await player.draw(2);
                                } else {
                                    await target.damage(1);
                                }
                            }
                        },
                        "skill_id": "tanqu_round_end",
                        sub: true,
                        sourceSkill: "tanqu",
                        "_priority": 0,
                    },
                    damage_mark: {
                        trigger: { global: "damage" },
                        forced: true,
                        popup: false,
                        silent: true,
                        charlotte: true,
                        content(event, trigger, player) {
                            player.markSkill("tanqu");
                        },
                        "skill_id": "tanqu_damage_mark",
                        sub: true,
                        sourceSkill: "tanqu",
                        "_priority": 0,
                    },
                },
                "skill_id": "tanqu",
                "_priority": 0,
            },
            qichen_jielie: {
                locked: true,
                group: ["qichen_jielie_trig", "qichen_jielie_reset"],
                subSkill: {
                    trig: {
                        trigger: {
                            global: "damageSource",
                        },
                        direct: true,
                        filter(event, player) {
                            const src = event.source;
                            if (!src || !src.isIn() || src === _status.currentPhase) return false;
                            if (!Array.isArray(player.storage.qichen_jielie_round_first)) return true;
                            return !player.storage.qichen_jielie_round_first.includes(src.playerid);
                        },
                        async content(event, trigger, player) {
                            const src = trigger.source;
                            if (!src || !src.isIn()) return;
                            player.storage.qichen_jielie_round_first ??= [];
                            player.storage.qichen_jielie_round_first.push(src.playerid);
                            const result = await player.chooseControl("选项一", "选项二")
                                .set("prompt", get.prompt("qichen_jielie", src))
                                .set("prompt2", "选项一：将手牌摸至场上未调离角色数张，然后弃置轮次数张牌；选项二：" + get.translation(src) + "可以对你使用一张牌")
                                .set("source", src)
                                .set("ai", () => {
                                    const evt = _status.event;
                                    const src = evt.source;
                                    if (get.attitude(evt.player, src) > 0) return "选项二";
                                    return "选项一";
                                })
                                .forResult();
                            if (result.control === "选项一") {
                                const num = game.filterPlayer(p => p.isIn() && !p.hasSkill("diaohulishan")).length;
                                await player.drawTo(num);
                                const discardNum = Math.min(game.roundNumber, player.countDiscardableCards(player, "he"));
                                if (discardNum > 0) await player.chooseToDiscard(discardNum, "he", true);
                            }
                            if (result.control === "选项二") {
                                player.logSkill("qichen_jielie", src);
                                const hasCard = src.countCards("hs", card => src.hasUseTarget(card, true, false) && src.canUse(card, player));
                                if (hasCard > 0) {
                                    const r2 = await src.chooseBool("〖讦裂〗是否对" + get.translation(player) + "使用一张牌？").set("ai", () => true).forResult();
                                    if (r2.bool) {
                                        const cardResult = await src.chooseCard("hs", false, card => src.hasUseTarget(card, true, false) && src.canUse(card, player)).set("prompt", "讦裂：选择一张牌对" + get.translation(player) + "使用").forResult();
                                        if (cardResult.bool && cardResult.cards?.length) {
                                            await src.useCard(cardResult.cards[0], player, false);
                                        }
                                    }
                                }
                            }
                        },
                        "skill_id": "qichen_jielie_trig",
                        sub: true,
                        sourceSkill: "qichen_jielie",
                        "_priority": 0,
                    },
                    reset: {
                        trigger: {
                            global: "roundStart",
                        },
                        forced: true,
                        popup: false,
                        silent: true,
                        charlotte: true,
                        content(event, trigger, player) {
                            player.storage.qichen_jielie_round_first = [];
                        },
                        "skill_id": "qichen_jielie_reset",
                        sub: true,
                        sourceSkill: "qichen_jielie",
                        "_priority": 20,
                    },
                },
                "skill_id": "qichen_jielie",
                "_priority": 0,
            },
};
