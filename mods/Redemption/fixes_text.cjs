// fixes_text.cjs — выверенные правки баффов, предметов, диалоговых кнопок, статусов (по ключам)
'use strict';
const B = 'Mods.Redemption.Buffs.hjson|', I = 'Mods.Redemption.Items.hjson|', D = 'Mods.Redemption.DialogueBox.hjson|', S = 'Mods.Redemption.StatusMessage.hjson|';
module.exports = {
  byKey: {
    // --- баффы, которые были переведены неверно ---
    [B + 'HazardLaserDebuff.Description']: 'Вас прожигает лазер!',
    [B + 'ElectrifiedDebuff.DisplayName']: 'Под напряжением',
    [B + 'ElectrifiedDebuff.Description']: 'зип-зап',
    [B + 'PillSickness.DisplayName']: 'Таблеточная болезнь',
    [B + 'PillSickness.Description']: 'Вас мутит',
    [B + 'IncisorDebuff.DisplayName']: 'Порезан',
    [B + 'IncisorDebuff.Description']: 'нарезан',
    [B + 'sansDebuff.DisplayName']: 'Санс',
    [B + 'sansDebuff.Description']: 'Плохое время, время',
    [B + 'TidalWakeDebuff.DisplayName']: 'Засос',
    [B + 'BabyRockpileBuff.DisplayName']: 'Малыш-камешек',
    [B + 'LogStaffBuff.DisplayName']: 'БРЕВНО',
    [B + 'CruxCardBuff.Description']: 'Щёлкните правой кнопкой мыши, чтобы развеять призванных духов.',
    [B + 'CruxCardCooldown.DisplayName']: 'Перезарядка карты духов',

    // --- предметы ---
    [I + 'LogStaff.DisplayName']: 'Посох-бревно',

    // --- кнопки диалогов ---
    [D + 'Offer']: 'Отдать {0}',
    [D + 'OfferHome']: 'Предложить жильё',
    [D + 'HireExtra']: 'Нанять помощника (300 рунических фишек)',
    [D + 'RequestCruxDescription']: 'Раскрывается во время Духовной прогулки.',
    [D + 'Advice.Androids']: 'Блуждающие андроиды',
    [D + 'Advice.Spirits']: 'Вред духам',
    [D + 'Advice.Undead']: 'Вред нежити',
    [D + 'Advice.Slimes']: 'Вред слизням',
    [D + 'Advice.FoolLeft']: 'Исчезновение Шута',
    [D + 'SpiritNiricLady.Offer']: 'Отдать 6 алмазов',
    [D + 'SpiritGathicMan.Offer']: 'Отдать боевой топор из могильной стали',
    [D + 'SpiritGathicMan.C2']: 'Миссия Черепокопателя',
    [D + 'SpiritGathicMan.C3']: 'Черепокопатель исчез',
    [D + 'SpiritDruid.Offer']: 'Отдать Дар природы',
    [D + 'SpiritCommonGuard.Offer']: 'Отдать дворянскую алебарду',
    [D + 'SpiritAssassin.Offer']: 'Отдать 3 паслёна',
    [D + 'SpiritZealot.Offer']: 'Отдать 5 душ света',
    [D + 'SpiritWalkerMan.C1']: 'Для чего нужно Кольцо мёртвых?',
    [D + 'DemonSpirit.Offer']: 'Отдать 5 душ ночи',
    [D + 'DemonSpirit.Present']: 'Показать Богоубийцу',
    [D + 'CloakedSpectre.Offer']: 'Отдать карты духов',
    [D + 'KS3.Offer']: 'Отдать уран',
    [D + 'Ragnos.GrabKey']: 'Взять Ключ Старейшины',
    [D + 'Ragnos.Present']: 'Показать Эури',
    [D + 'ForestNymph.2']: 'Подарить Англонский мистический цветок',
    [D + 'MurotanSpirit.C0']: 'Назначение крепости?',
    [D + 'Zephos.Sharpen2.Name']: 'Заточка II (25 серебра)',
    [D + 'Zephos.Sharpen3.Name']: 'Заточка III (1 золото)',
    [D + 'Zephos.ShineArmor2.Name']: 'Сияние брони II (80 серебра)',
    [D + 'Zephos.ShineArmor3.Name']: 'Сияние брони III (3 золота)',
    [D + 'Fallen.CopyCruxCard.Description#0']: 'Даёт копию карты духов, которую ты держишь в руке.',
    [D + 'Fallen.CopyCruxCard.Description#1']: 'Для этого Падшему понадобится пустая карта духов.',

    // --- сообщения о прогрессе/смерти ---
    [S + 'Other.Caution']: 'ОСТОРОЖНО: у вас включена шуточная настройка (Funni), влияющая на генерацию мира. Если вы только что создали мир, проверьте, какая из них включена, и отключите её на будущее.',
    [S + 'Death.Incandesence']: '{0} был слишком ослепителен',
    [S + 'Other.Restless']: 'Вы чувствуете беспокойство...',
  },
  regex: [],
};
