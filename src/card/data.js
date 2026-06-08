import { lib, game, ui, get, ai, _status } from "noname";
export const cardData = {
            qichen_lianjunshengyan: {
                fullskin: true,
                audio: true,
                type: "trick",
                enable: true,
                filterTarget(card, player, target) {
                    return target != player && target.group && target.group != player.group;
                },
                selectTarget: 1,
                changeTarget(player, targets) {
                    const target = targets[0];
                    if (!target) {
                        return;
                    }
                    if (!targets.includes(player)) {
                        targets.push(player);
                    }
                    game.filterPlayer(current => {
                        return current != target && current.group == target.group && !current.hasSkill("diaohulishan");
                    }, targets);
                },
                content() {
                    "step 0";
                    if (target == player) {
                        const num = targets.length - 1;
                        const damaged = target.maxHp - target.hp;
                        if (damaged == 0) {
                            target.draw(num);
                            event.finish();
                        } else {
                            const list = [];
                            for (let i = Math.min(num, damaged); i >= 0; i--) {
                                list.push("摸" + (num - i) + "回" + i);
                            }
                            target.chooseControl(list).set("prompt", "请分配自己的摸牌数和回复量").ai = function () {
                                return 0;
                            };
                        }
                    } else {
                        target.draw();
                    }
                    "step 1";
                    if (target != player) {
                        target.link(false);
                    } else if (typeof result.control == "string") {
                        const index = result.control.indexOf("回");
                        const draw = parseInt(result.control.slice(1, index));
                        const recover = parseInt(result.control.slice(index + 1));
                        if (draw) {
                            target.draw(draw);
                        }
                        if (recover) {
                            target.recover(recover);
                        }
                    }
                },
                ai: {
                    order: 6,
                    value: 4,
                    useful: 2,
                    result: {
                        target(player, target) {
                            if (player == target) {
                                return 2;
                            }
                            return 1;
                        },
                    },
                },
            },
            qichen_yiyi: {
                fullskin: true,
                audio: true,
                type: "trick",
                enable: true,
                /**
                 * 出牌阶段，对你和与你势力相同的角色使用：先合法选择自己为锚点，再在 changeTarget 中展开为
                 * 「你 + 所有与你势力相同且在场的其他角色」（与扩展内联军盛宴写法一致，且每名目标单独结算 content）。
                 */
                filterTarget(card, player, target) {
                    return target === player;
                },
                selectTarget: 1,
                changeTarget(player, targets) {
                    targets.length = 0;
                    targets.push(player);
                    game.filterPlayer(current => {
                        return current !== player && player.group && current.group === player.group && current.isIn();
                    }, targets);
                    targets.sortBySeat(player);
                },
                content() {
                    target.draw(2);
                    target.chooseToDiscard(2, "he", true).ai = get.disvalue;
                },
                ai: {
                    order: 7,
                    value: 5,
                    useful: 3,
                    tag: {
                        multitarget: true,
                        draw: 2,
                        loseCard: 2,
                        discard: 2,
                    },
                    result: {
                        target(player, target) {
                            if (target === player) {
                                return 2;
                            }
                            return player.group && target.group === player.group ? 1.5 : 0;
                        },
                    },
                },
            },
};
