/**
 * 扩展锦囊插画：extension/奇臣传/image/card/{卡牌键名}.jpg（ext: 由无名解析）
 */
export function patchCardPackImages(cards) {
	for (const name of Object.keys(cards)) {
		delete cards[name].cardimage;
		cards[name].image = `ext:奇臣传/image/card/${name}.jpg`;
	}
}
