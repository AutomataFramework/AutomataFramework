/* eslint-disable */
import { getLocale, experimentalStaticLocale } from "../runtime.js"

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */
/** @typedef {{}} AccessibilityInputs */
/** @typedef {{}} ArrowsInputs */
/** @typedef {{}} Askmainmenu2Inputs */
/** @typedef {{}} Askmainmenubody3Inputs */
/** @typedef {{}} Askmainmenuyes3Inputs */
/** @typedef {{}} AutosaveInputs */
/** @typedef {{}} BackInputs */
/** @typedef {{}} BiggerInputs */
/** @typedef {{}} BuzzInputs */
/** @typedef {{}} CaptionsInputs */
/** @typedef {{}} ChosenInputs */
/** @typedef {{}} Clickleft1Inputs */
/** @typedef {{}} Clickmiddle1Inputs */
/** @typedef {{}} Clickright1Inputs */
/** @typedef {{}} Clicktotry2Inputs */
/** @typedef {{}} CloseInputs */
/** @typedef {{}} _ContinueInputs */
/** @typedef {{}} ContrastInputs */
/** @typedef {{}} Contrastmore1Inputs */
/** @typedef {{}} Contrastmost1Inputs */
/** @typedef {{}} Contrastnormal1Inputs */
/** @typedef {{}} ControlsInputs */
/** @typedef {{}} Copysaved1Inputs */
/** @typedef {{}} CreditsInputs */
/** @typedef {{}} DoneInputs */
/** @typedef {{}} EffectsInputs */
/** @typedef {{}} EmptyInputs */
/** @typedef {{}} Episodecomingsoon2Inputs */
/** @typedef {{}} Episodedone1Inputs */
/** @typedef {{}} Episodenotinedition3Inputs */
/** @typedef {{}} Exportsave1Inputs */
/** @typedef {{}} Flashingbody1Inputs */
/** @typedef {{}} Flashingok1Inputs */
/** @typedef {{}} Flashingtitle1Inputs */
/** @typedef {{}} Framecounter1Inputs */
/** @typedef {{ fps: NonNullable<unknown>, lowest: NonNullable<unknown> }} Framesnow1Inputs */
/** @typedef {{}} FullscreenInputs */
/** @typedef {{}} Getnewversion2Inputs */
/** @typedef {{}} Goon1Inputs */
/** @typedef {{}} GraphicsInputs */
/** @typedef {{}} Graphicsauto1Inputs */
/** @typedef {{}} Graphicshigh1Inputs */
/** @typedef {{}} Graphicslow1Inputs */
/** @typedef {{}} Graphicsmedium1Inputs */
/** @typedef {{}} Helpbuttons1Inputs */
/** @typedef {{}} Helpbuttonssays2Inputs */
/** @typedef {{}} Helphearing1Inputs */
/** @typedef {{}} Helphearingsays2Inputs */
/** @typedef {{}} Helpseeing1Inputs */
/** @typedef {{}} Helpseeingsays2Inputs */
/** @typedef {{}} Holdtap1Inputs */
/** @typedef {{}} Importsave1Inputs */
/** @typedef {{}} LanguageInputs */
/** @typedef {{}} Leavefullscreen1Inputs */
/** @typedef {{}} LessInputs */
/** @typedef {{}} LoadingInputs */
/** @typedef {{}} LoseInputs */
/** @typedef {{}} Mainmenu1Inputs */
/** @typedef {{}} MasterInputs */
/** @typedef {{}} MoreInputs */
/** @typedef {{}} MotionInputs */
/** @typedef {{}} Motionless1Inputs */
/** @typedef {{}} Motionnone1Inputs */
/** @typedef {{}} Motionnormal1Inputs */
/** @typedef {{}} Movebuttons1Inputs */
/** @typedef {{}} Movedown1Inputs */
/** @typedef {{}} Moveit1Inputs */
/** @typedef {{}} Moveleft1Inputs */
/** @typedef {{}} Moveright1Inputs */
/** @typedef {{}} Moveup1Inputs */
/** @typedef {{}} MusicInputs */
/** @typedef {{}} MuteInputs */
/** @typedef {{}} Mutebutton1Inputs */
/** @typedef {{}} NarrateInputs */
/** @typedef {{}} Newgame1Inputs */
/** @typedef {{}} Newversion1Inputs */
/** @typedef {{}} Nextcontrol1Inputs */
/** @typedef {{}} Nextepisode1Inputs */
/** @typedef {{}} Nextepisodeis2Inputs */
/** @typedef {{}} Nographicscard2Inputs */
/** @typedef {{}} Nomoreepisodes2Inputs */
/** @typedef {{}} Nothingsaved1Inputs */
/** @typedef {{}} OffInputs */
/** @typedef {{}} OnInputs */
/** @typedef {{}} OopsInputs */
/** @typedef {{}} Oopsbody1Inputs */
/** @typedef {{ player: NonNullable<unknown> }} Padgone1Inputs */
/** @typedef {{}} PausedInputs */
/** @typedef {{}} Picklanguage1Inputs */
/** @typedef {{}} Pinchin1Inputs */
/** @typedef {{}} Pinchout1Inputs */
/** @typedef {{}} Playagain1Inputs */
/** @typedef {{}} Playnextepisode2Inputs */
/** @typedef {{}} Playupright1Inputs */
/** @typedef {{ number: NonNullable<unknown> }} PlayerInputs */
/** @typedef {{}} Presskey1Inputs */
/** @typedef {{}} Putback1Inputs */
/** @typedef {{}} Putcontrolsback2Inputs */
/** @typedef {{}} ResumeInputs */
/** @typedef {{}} Savebroughtin2Inputs */
/** @typedef {{}} Savenotread2Inputs */
/** @typedef {{}} Savetoonew2Inputs */
/** @typedef {{}} SavesInputs */
/** @typedef {{}} Scrolldown1Inputs */
/** @typedef {{}} Scrollleft1Inputs */
/** @typedef {{}} Scrollright1Inputs */
/** @typedef {{}} Scrolltwofingers2Inputs */
/** @typedef {{}} Scrollup1Inputs */
/** @typedef {{}} Seethecode2Inputs */
/** @typedef {{}} SettingsInputs */
/** @typedef {{}} Sizebig1Inputs */
/** @typedef {{}} Sizebiggest1Inputs */
/** @typedef {{}} Sizenormal1Inputs */
/** @typedef {{}} Sizesmall1Inputs */
/** @typedef {{}} SkipInputs */
/** @typedef {{ number: NonNullable<unknown> }} SlotInputs */
/** @typedef {{}} SmallerInputs */
/** @typedef {{}} SoundInputs */
/** @typedef {{}} Soundcues1Inputs */
/** @typedef {{}} StayInputs */
/** @typedef {{ left: NonNullable<unknown>, right: NonNullable<unknown>, up: NonNullable<unknown>, down: NonNullable<unknown> }} Stickkeys1Inputs */
/** @typedef {{}} Taptotry2Inputs */
/** @typedef {{}} Textbig1Inputs */
/** @typedef {{}} Textbigger1Inputs */
/** @typedef {{}} Textnormal1Inputs */
/** @typedef {{}} Textsize1Inputs */
/** @typedef {{}} TodayInputs */
/** @typedef {{}} Tryagain1Inputs */
/** @typedef {{}} Turnsideways1Inputs */
/** @typedef {{}} Turnsidewaysbody2Inputs */
/** @typedef {{}} WinInputs */
/** @typedef {{}} YesInputs */
import * as __en from "./en.js"
import * as __es from "./es.js"
/**
* | output |
* | --- |
* | "Accessibility" |
*
* @param {AccessibilityInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const accessibility = /** @type {((inputs?: AccessibilityInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<AccessibilityInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.accessibility(inputs)
	return __en.accessibility(inputs)
});
/**
* | output |
* | --- |
* | "Arrows" |
*
* @param {ArrowsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const arrows = /** @type {((inputs?: ArrowsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<ArrowsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.arrows(inputs)
	return __en.arrows(inputs)
});
/**
* | output |
* | --- |
* | "Go to the main menu?" |
*
* @param {Askmainmenu2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const askmainmenu2 = /** @type {((inputs?: Askmainmenu2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Askmainmenu2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.askmainmenu2(inputs)
	return __en.askmainmenu2(inputs)
});
export { askmainmenu2 as "askMainMenu" }
/**
* | output |
* | --- |
* | "You will lose what you did since your last save." |
*
* @param {Askmainmenubody3Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const askmainmenubody3 = /** @type {((inputs?: Askmainmenubody3Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Askmainmenubody3Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.askmainmenubody3(inputs)
	return __en.askmainmenubody3(inputs)
});
export { askmainmenubody3 as "askMainMenuBody" }
/**
* | output |
* | --- |
* | "Go to main menu" |
*
* @param {Askmainmenuyes3Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const askmainmenuyes3 = /** @type {((inputs?: Askmainmenuyes3Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Askmainmenuyes3Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.askmainmenuyes3(inputs)
	return __en.askmainmenuyes3(inputs)
});
export { askmainmenuyes3 as "askMainMenuYes" }
/**
* | output |
* | --- |
* | "Autosave" |
*
* @param {AutosaveInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const autosave = /** @type {((inputs?: AutosaveInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<AutosaveInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.autosave(inputs)
	return __en.autosave(inputs)
});
/**
* | output |
* | --- |
* | "Back" |
*
* @param {BackInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const back = /** @type {((inputs?: BackInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<BackInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.back(inputs)
	return __en.back(inputs)
});
/**
* | output |
* | --- |
* | "Bigger" |
*
* @param {BiggerInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const bigger = /** @type {((inputs?: BiggerInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<BiggerInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.bigger(inputs)
	return __en.bigger(inputs)
});
/**
* | output |
* | --- |
* | "Phone buzz" |
*
* @param {BuzzInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const buzz = /** @type {((inputs?: BuzzInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<BuzzInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.buzz(inputs)
	return __en.buzz(inputs)
});
/**
* | output |
* | --- |
* | "Show sounds as words" |
*
* @param {CaptionsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const captions = /** @type {((inputs?: CaptionsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<CaptionsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.captions(inputs)
	return __en.captions(inputs)
});
/**
* | output |
* | --- |
* | "chosen" |
*
* @param {ChosenInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const chosen = /** @type {((inputs?: ChosenInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<ChosenInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.chosen(inputs)
	return __en.chosen(inputs)
});
/**
* | output |
* | --- |
* | "Click" |
*
* @param {Clickleft1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const clickleft1 = /** @type {((inputs?: Clickleft1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clickleft1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.clickleft1(inputs)
	return __en.clickleft1(inputs)
});
export { clickleft1 as "clickLeft" }
/**
* | output |
* | --- |
* | "Middle click" |
*
* @param {Clickmiddle1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const clickmiddle1 = /** @type {((inputs?: Clickmiddle1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clickmiddle1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.clickmiddle1(inputs)
	return __en.clickmiddle1(inputs)
});
export { clickmiddle1 as "clickMiddle" }
/**
* | output |
* | --- |
* | "Right click" |
*
* @param {Clickright1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const clickright1 = /** @type {((inputs?: Clickright1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clickright1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.clickright1(inputs)
	return __en.clickright1(inputs)
});
export { clickright1 as "clickRight" }
/**
* | output |
* | --- |
* | "Click to try" |
*
* @param {Clicktotry2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const clicktotry2 = /** @type {((inputs?: Clicktotry2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clicktotry2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.clicktotry2(inputs)
	return __en.clicktotry2(inputs)
});
export { clicktotry2 as "clickToTry" }
/**
* | output |
* | --- |
* | "Close" |
*
* @param {CloseInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const close = /** @type {((inputs?: CloseInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<CloseInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.close(inputs)
	return __en.close(inputs)
});
/**
* | output |
* | --- |
* | "Continue" |
*
* @param {_ContinueInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const _continue = /** @type {((inputs?: _ContinueInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<_ContinueInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es._continue(inputs)
	return __en._continue(inputs)
});
export { _continue as "continue" }
/**
* | output |
* | --- |
* | "More contrast" |
*
* @param {ContrastInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const contrast = /** @type {((inputs?: ContrastInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<ContrastInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.contrast(inputs)
	return __en.contrast(inputs)
});
/**
* | output |
* | --- |
* | "More" |
*
* @param {Contrastmore1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const contrastmore1 = /** @type {((inputs?: Contrastmore1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Contrastmore1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.contrastmore1(inputs)
	return __en.contrastmore1(inputs)
});
export { contrastmore1 as "contrastMore" }
/**
* | output |
* | --- |
* | "Most" |
*
* @param {Contrastmost1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const contrastmost1 = /** @type {((inputs?: Contrastmost1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Contrastmost1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.contrastmost1(inputs)
	return __en.contrastmost1(inputs)
});
export { contrastmost1 as "contrastMost" }
/**
* | output |
* | --- |
* | "Normal" |
*
* @param {Contrastnormal1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const contrastnormal1 = /** @type {((inputs?: Contrastnormal1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Contrastnormal1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.contrastnormal1(inputs)
	return __en.contrastnormal1(inputs)
});
export { contrastnormal1 as "contrastNormal" }
/**
* | output |
* | --- |
* | "Controls" |
*
* @param {ControlsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const controls = /** @type {((inputs?: ControlsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<ControlsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.controls(inputs)
	return __en.controls(inputs)
});
/**
* | output |
* | --- |
* | "A copy is on this device now." |
*
* @param {Copysaved1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const copysaved1 = /** @type {((inputs?: Copysaved1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copysaved1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.copysaved1(inputs)
	return __en.copysaved1(inputs)
});
export { copysaved1 as "copySaved" }
/**
* | output |
* | --- |
* | "Credits" |
*
* @param {CreditsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const credits = /** @type {((inputs?: CreditsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<CreditsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.credits(inputs)
	return __en.credits(inputs)
});
/**
* | output |
* | --- |
* | "Done" |
*
* @param {DoneInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const done = /** @type {((inputs?: DoneInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<DoneInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.done(inputs)
	return __en.done(inputs)
});
/**
* | output |
* | --- |
* | "Effects" |
*
* @param {EffectsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const effects = /** @type {((inputs?: EffectsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<EffectsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.effects(inputs)
	return __en.effects(inputs)
});
/**
* | output |
* | --- |
* | "Empty" |
*
* @param {EmptyInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const empty = /** @type {((inputs?: EmptyInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<EmptyInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.empty(inputs)
	return __en.empty(inputs)
});
/**
* | output |
* | --- |
* | "Coming soon. Check back later!" |
*
* @param {Episodecomingsoon2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const episodecomingsoon2 = /** @type {((inputs?: Episodecomingsoon2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Episodecomingsoon2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.episodecomingsoon2(inputs)
	return __en.episodecomingsoon2(inputs)
});
export { episodecomingsoon2 as "episodeComingSoon" }
/**
* | output |
* | --- |
* | "Episode finished!" |
*
* @param {Episodedone1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const episodedone1 = /** @type {((inputs?: Episodedone1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Episodedone1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.episodedone1(inputs)
	return __en.episodedone1(inputs)
});
export { episodedone1 as "episodeDone" }
/**
* | output |
* | --- |
* | "This episode isn't in your edition of the game." |
*
* @param {Episodenotinedition3Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const episodenotinedition3 = /** @type {((inputs?: Episodenotinedition3Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Episodenotinedition3Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.episodenotinedition3(inputs)
	return __en.episodenotinedition3(inputs)
});
export { episodenotinedition3 as "episodeNotInEdition" }
/**
* | output |
* | --- |
* | "Save a copy to this device" |
*
* @param {Exportsave1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const exportsave1 = /** @type {((inputs?: Exportsave1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Exportsave1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.exportsave1(inputs)
	return __en.exportsave1(inputs)
});
export { exportsave1 as "exportSave" }
/**
* | output |
* | --- |
* | "This game has flashing lights. If they can make you unwell, take care or stop playing." |
*
* @param {Flashingbody1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const flashingbody1 = /** @type {((inputs?: Flashingbody1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Flashingbody1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.flashingbody1(inputs)
	return __en.flashingbody1(inputs)
});
export { flashingbody1 as "flashingBody" }
/**
* | output |
* | --- |
* | "OK, let's play" |
*
* @param {Flashingok1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const flashingok1 = /** @type {((inputs?: Flashingok1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Flashingok1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.flashingok1(inputs)
	return __en.flashingok1(inputs)
});
export { flashingok1 as "flashingOk" }
/**
* | output |
* | --- |
* | "Flashing lights" |
*
* @param {Flashingtitle1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const flashingtitle1 = /** @type {((inputs?: Flashingtitle1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Flashingtitle1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.flashingtitle1(inputs)
	return __en.flashingtitle1(inputs)
});
export { flashingtitle1 as "flashingTitle" }
/**
* | output |
* | --- |
* | "Show frame count" |
*
* @param {Framecounter1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const framecounter1 = /** @type {((inputs?: Framecounter1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Framecounter1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.framecounter1(inputs)
	return __en.framecounter1(inputs)
});
export { framecounter1 as "frameCounter" }
/**
* | output |
* | --- |
* | "{fps} frames a second · lowest {lowest}" |
*
* @param {Framesnow1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const framesnow1 = /** @type {((inputs: Framesnow1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Framesnow1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.framesnow1(inputs)
	return __en.framesnow1(inputs)
});
export { framesnow1 as "framesNow" }
/**
* | output |
* | --- |
* | "Full screen" |
*
* @param {FullscreenInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const fullscreen = /** @type {((inputs?: FullscreenInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<FullscreenInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.fullscreen(inputs)
	return __en.fullscreen(inputs)
});
/**
* | output |
* | --- |
* | "Get it now" |
*
* @param {Getnewversion2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const getnewversion2 = /** @type {((inputs?: Getnewversion2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Getnewversion2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.getnewversion2(inputs)
	return __en.getnewversion2(inputs)
});
export { getnewversion2 as "getNewVersion" }
/**
* | output |
* | --- |
* | "Go on" |
*
* @param {Goon1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const goon1 = /** @type {((inputs?: Goon1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Goon1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.goon1(inputs)
	return __en.goon1(inputs)
});
export { goon1 as "goOn" }
/**
* | output |
* | --- |
* | "Graphics" |
*
* @param {GraphicsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const graphics = /** @type {((inputs?: GraphicsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<GraphicsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.graphics(inputs)
	return __en.graphics(inputs)
});
/**
* | output |
* | --- |
* | "Auto" |
*
* @param {Graphicsauto1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const graphicsauto1 = /** @type {((inputs?: Graphicsauto1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Graphicsauto1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.graphicsauto1(inputs)
	return __en.graphicsauto1(inputs)
});
export { graphicsauto1 as "graphicsAuto" }
/**
* | output |
* | --- |
* | "High" |
*
* @param {Graphicshigh1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const graphicshigh1 = /** @type {((inputs?: Graphicshigh1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Graphicshigh1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.graphicshigh1(inputs)
	return __en.graphicshigh1(inputs)
});
export { graphicshigh1 as "graphicsHigh" }
/**
* | output |
* | --- |
* | "Low" |
*
* @param {Graphicslow1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const graphicslow1 = /** @type {((inputs?: Graphicslow1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Graphicslow1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.graphicslow1(inputs)
	return __en.graphicslow1(inputs)
});
export { graphicslow1 as "graphicsLow" }
/**
* | output |
* | --- |
* | "Medium" |
*
* @param {Graphicsmedium1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const graphicsmedium1 = /** @type {((inputs?: Graphicsmedium1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Graphicsmedium1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.graphicsmedium1(inputs)
	return __en.graphicsmedium1(inputs)
});
export { graphicsmedium1 as "graphicsMedium" }
/**
* | output |
* | --- |
* | "Help with buttons" |
*
* @param {Helpbuttons1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const helpbuttons1 = /** @type {((inputs?: Helpbuttons1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Helpbuttons1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.helpbuttons1(inputs)
	return __en.helpbuttons1(inputs)
});
export { helpbuttons1 as "helpButtons" }
/**
* | output |
* | --- |
* | "Tap instead of hold, bigger buttons on the screen" |
*
* @param {Helpbuttonssays2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const helpbuttonssays2 = /** @type {((inputs?: Helpbuttonssays2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Helpbuttonssays2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.helpbuttonssays2(inputs)
	return __en.helpbuttonssays2(inputs)
});
export { helpbuttonssays2 as "helpButtonsSays" }
/**
* | output |
* | --- |
* | "Help hearing" |
*
* @param {Helphearing1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const helphearing1 = /** @type {((inputs?: Helphearing1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Helphearing1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.helphearing1(inputs)
	return __en.helphearing1(inputs)
});
export { helphearing1 as "helpHearing" }
/**
* | output |
* | --- |
* | "Sounds shown as words" |
*
* @param {Helphearingsays2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const helphearingsays2 = /** @type {((inputs?: Helphearingsays2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Helphearingsays2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.helphearingsays2(inputs)
	return __en.helphearingsays2(inputs)
});
export { helphearingsays2 as "helpHearingSays" }
/**
* | output |
* | --- |
* | "Help seeing" |
*
* @param {Helpseeing1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const helpseeing1 = /** @type {((inputs?: Helpseeing1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Helpseeing1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.helpseeing1(inputs)
	return __en.helpseeing1(inputs)
});
export { helpseeing1 as "helpSeeing" }
/**
* | output |
* | --- |
* | "Bigger words, stronger colours, menus read out loud" |
*
* @param {Helpseeingsays2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const helpseeingsays2 = /** @type {((inputs?: Helpseeingsays2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Helpseeingsays2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.helpseeingsays2(inputs)
	return __en.helpseeingsays2(inputs)
});
export { helpseeingsays2 as "helpSeeingSays" }
/**
* | output |
* | --- |
* | "Tap instead of hold" |
*
* @param {Holdtap1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const holdtap1 = /** @type {((inputs?: Holdtap1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Holdtap1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.holdtap1(inputs)
	return __en.holdtap1(inputs)
});
export { holdtap1 as "holdTap" }
/**
* | output |
* | --- |
* | "Bring in a save" |
*
* @param {Importsave1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const importsave1 = /** @type {((inputs?: Importsave1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Importsave1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.importsave1(inputs)
	return __en.importsave1(inputs)
});
export { importsave1 as "importSave" }
/**
* | output |
* | --- |
* | "Language" |
*
* @param {LanguageInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const language = /** @type {((inputs?: LanguageInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<LanguageInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.language(inputs)
	return __en.language(inputs)
});
/**
* | output |
* | --- |
* | "Leave full screen" |
*
* @param {Leavefullscreen1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const leavefullscreen1 = /** @type {((inputs?: Leavefullscreen1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Leavefullscreen1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.leavefullscreen1(inputs)
	return __en.leavefullscreen1(inputs)
});
export { leavefullscreen1 as "leaveFullscreen" }
/**
* | output |
* | --- |
* | "Less" |
*
* @param {LessInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const less = /** @type {((inputs?: LessInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<LessInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.less(inputs)
	return __en.less(inputs)
});
/**
* | output |
* | --- |
* | "Loading" |
*
* @param {LoadingInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const loading = /** @type {((inputs?: LoadingInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<LoadingInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.loading(inputs)
	return __en.loading(inputs)
});
/**
* | output |
* | --- |
* | "Out of time" |
*
* @param {LoseInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const lose = /** @type {((inputs?: LoseInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<LoseInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.lose(inputs)
	return __en.lose(inputs)
});
/**
* | output |
* | --- |
* | "Main menu" |
*
* @param {Mainmenu1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const mainmenu1 = /** @type {((inputs?: Mainmenu1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Mainmenu1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.mainmenu1(inputs)
	return __en.mainmenu1(inputs)
});
export { mainmenu1 as "mainMenu" }
/**
* | output |
* | --- |
* | "Everything" |
*
* @param {MasterInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const master = /** @type {((inputs?: MasterInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<MasterInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.master(inputs)
	return __en.master(inputs)
});
/**
* | output |
* | --- |
* | "More" |
*
* @param {MoreInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const more = /** @type {((inputs?: MoreInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<MoreInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.more(inputs)
	return __en.more(inputs)
});
/**
* | output |
* | --- |
* | "Less motion" |
*
* @param {MotionInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const motion = /** @type {((inputs?: MotionInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<MotionInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.motion(inputs)
	return __en.motion(inputs)
});
/**
* | output |
* | --- |
* | "Less" |
*
* @param {Motionless1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const motionless1 = /** @type {((inputs?: Motionless1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Motionless1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.motionless1(inputs)
	return __en.motionless1(inputs)
});
export { motionless1 as "motionLess" }
/**
* | output |
* | --- |
* | "None" |
*
* @param {Motionnone1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const motionnone1 = /** @type {((inputs?: Motionnone1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Motionnone1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.motionnone1(inputs)
	return __en.motionnone1(inputs)
});
export { motionnone1 as "motionNone" }
/**
* | output |
* | --- |
* | "Normal" |
*
* @param {Motionnormal1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const motionnormal1 = /** @type {((inputs?: Motionnormal1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Motionnormal1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.motionnormal1(inputs)
	return __en.motionnormal1(inputs)
});
export { motionnormal1 as "motionNormal" }
/**
* | output |
* | --- |
* | "Move the on-screen buttons" |
*
* @param {Movebuttons1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const movebuttons1 = /** @type {((inputs?: Movebuttons1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Movebuttons1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.movebuttons1(inputs)
	return __en.movebuttons1(inputs)
});
export { movebuttons1 as "moveButtons" }
/**
* | output |
* | --- |
* | "Down" |
*
* @param {Movedown1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const movedown1 = /** @type {((inputs?: Movedown1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Movedown1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.movedown1(inputs)
	return __en.movedown1(inputs)
});
export { movedown1 as "moveDown" }
/**
* | output |
* | --- |
* | "Move it" |
*
* @param {Moveit1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const moveit1 = /** @type {((inputs?: Moveit1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Moveit1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.moveit1(inputs)
	return __en.moveit1(inputs)
});
export { moveit1 as "moveIt" }
/**
* | output |
* | --- |
* | "Left" |
*
* @param {Moveleft1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const moveleft1 = /** @type {((inputs?: Moveleft1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Moveleft1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.moveleft1(inputs)
	return __en.moveleft1(inputs)
});
export { moveleft1 as "moveLeft" }
/**
* | output |
* | --- |
* | "Right" |
*
* @param {Moveright1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const moveright1 = /** @type {((inputs?: Moveright1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Moveright1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.moveright1(inputs)
	return __en.moveright1(inputs)
});
export { moveright1 as "moveRight" }
/**
* | output |
* | --- |
* | "Up" |
*
* @param {Moveup1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const moveup1 = /** @type {((inputs?: Moveup1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Moveup1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.moveup1(inputs)
	return __en.moveup1(inputs)
});
export { moveup1 as "moveUp" }
/**
* | output |
* | --- |
* | "Music" |
*
* @param {MusicInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const music = /** @type {((inputs?: MusicInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<MusicInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.music(inputs)
	return __en.music(inputs)
});
/**
* | output |
* | --- |
* | "Mute all sound" |
*
* @param {MuteInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const mute = /** @type {((inputs?: MuteInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<MuteInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.mute(inputs)
	return __en.mute(inputs)
});
/**
* | output |
* | --- |
* | "Mute" |
*
* @param {Mutebutton1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const mutebutton1 = /** @type {((inputs?: Mutebutton1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Mutebutton1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.mutebutton1(inputs)
	return __en.mutebutton1(inputs)
});
export { mutebutton1 as "muteButton" }
/**
* | output |
* | --- |
* | "Read menus out loud" |
*
* @param {NarrateInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const narrate = /** @type {((inputs?: NarrateInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<NarrateInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.narrate(inputs)
	return __en.narrate(inputs)
});
/**
* | output |
* | --- |
* | "New game" |
*
* @param {Newgame1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const newgame1 = /** @type {((inputs?: Newgame1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Newgame1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.newgame1(inputs)
	return __en.newgame1(inputs)
});
export { newgame1 as "newGame" }
/**
* | output |
* | --- |
* | "A new version of the game is ready." |
*
* @param {Newversion1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const newversion1 = /** @type {((inputs?: Newversion1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Newversion1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.newversion1(inputs)
	return __en.newversion1(inputs)
});
export { newversion1 as "newVersion" }
/**
* | output |
* | --- |
* | "Next button" |
*
* @param {Nextcontrol1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const nextcontrol1 = /** @type {((inputs?: Nextcontrol1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nextcontrol1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.nextcontrol1(inputs)
	return __en.nextcontrol1(inputs)
});
export { nextcontrol1 as "nextControl" }
/**
* | output |
* | --- |
* | "Next episode" |
*
* @param {Nextepisode1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const nextepisode1 = /** @type {((inputs?: Nextepisode1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nextepisode1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.nextepisode1(inputs)
	return __en.nextepisode1(inputs)
});
export { nextepisode1 as "nextEpisode" }
/**
* | output |
* | --- |
* | "Next episode:" |
*
* @param {Nextepisodeis2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const nextepisodeis2 = /** @type {((inputs?: Nextepisodeis2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nextepisodeis2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.nextepisodeis2(inputs)
	return __en.nextepisodeis2(inputs)
});
export { nextepisodeis2 as "nextEpisodeIs" }
/**
* | output |
* | --- |
* | "This device has no graphics card the game can use, so it may run slowly." |
*
* @param {Nographicscard2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const nographicscard2 = /** @type {((inputs?: Nographicscard2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nographicscard2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.nographicscard2(inputs)
	return __en.nographicscard2(inputs)
});
export { nographicscard2 as "noGraphicsCard" }
/**
* | output |
* | --- |
* | "That's every episode for now. Thanks for playing!" |
*
* @param {Nomoreepisodes2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const nomoreepisodes2 = /** @type {((inputs?: Nomoreepisodes2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nomoreepisodes2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.nomoreepisodes2(inputs)
	return __en.nomoreepisodes2(inputs)
});
export { nomoreepisodes2 as "noMoreEpisodes" }
/**
* | output |
* | --- |
* | "Nothing is saved yet." |
*
* @param {Nothingsaved1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const nothingsaved1 = /** @type {((inputs?: Nothingsaved1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nothingsaved1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.nothingsaved1(inputs)
	return __en.nothingsaved1(inputs)
});
export { nothingsaved1 as "nothingSaved" }
/**
* | output |
* | --- |
* | "Off" |
*
* @param {OffInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const off = /** @type {((inputs?: OffInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<OffInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.off(inputs)
	return __en.off(inputs)
});
/**
* | output |
* | --- |
* | "On" |
*
* @param {OnInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const on = /** @type {((inputs?: OnInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<OnInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.on(inputs)
	return __en.on(inputs)
});
/**
* | output |
* | --- |
* | "Something went wrong" |
*
* @param {OopsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const oops = /** @type {((inputs?: OopsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<OopsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.oops(inputs)
	return __en.oops(inputs)
});
/**
* | output |
* | --- |
* | "The game hit a problem. Your saves are safe." |
*
* @param {Oopsbody1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const oopsbody1 = /** @type {((inputs?: Oopsbody1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Oopsbody1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.oopsbody1(inputs)
	return __en.oopsbody1(inputs)
});
export { oopsbody1 as "oopsBody" }
/**
* | output |
* | --- |
* | "{player}: the controller came unplugged. Plug it back in, or play by touch or keys." |
*
* @param {Padgone1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const padgone1 = /** @type {((inputs: Padgone1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Padgone1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.padgone1(inputs)
	return __en.padgone1(inputs)
});
export { padgone1 as "padGone" }
/**
* | output |
* | --- |
* | "Paused" |
*
* @param {PausedInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const paused = /** @type {((inputs?: PausedInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<PausedInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.paused(inputs)
	return __en.paused(inputs)
});
/**
* | output |
* | --- |
* | "Pick your language" |
*
* @param {Picklanguage1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const picklanguage1 = /** @type {((inputs?: Picklanguage1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Picklanguage1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.picklanguage1(inputs)
	return __en.picklanguage1(inputs)
});
export { picklanguage1 as "pickLanguage" }
/**
* | output |
* | --- |
* | "Pinch" |
*
* @param {Pinchin1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const pinchin1 = /** @type {((inputs?: Pinchin1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pinchin1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.pinchin1(inputs)
	return __en.pinchin1(inputs)
});
export { pinchin1 as "pinchIn" }
/**
* | output |
* | --- |
* | "Spread fingers" |
*
* @param {Pinchout1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const pinchout1 = /** @type {((inputs?: Pinchout1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pinchout1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.pinchout1(inputs)
	return __en.pinchout1(inputs)
});
export { pinchout1 as "pinchOut" }
/**
* | output |
* | --- |
* | "Play again" |
*
* @param {Playagain1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const playagain1 = /** @type {((inputs?: Playagain1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Playagain1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.playagain1(inputs)
	return __en.playagain1(inputs)
});
export { playagain1 as "playAgain" }
/**
* | output |
* | --- |
* | "Play next episode" |
*
* @param {Playnextepisode2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const playnextepisode2 = /** @type {((inputs?: Playnextepisode2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Playnextepisode2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.playnextepisode2(inputs)
	return __en.playnextepisode2(inputs)
});
export { playnextepisode2 as "playNextEpisode" }
/**
* | output |
* | --- |
* | "Play upright anyway" |
*
* @param {Playupright1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const playupright1 = /** @type {((inputs?: Playupright1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Playupright1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.playupright1(inputs)
	return __en.playupright1(inputs)
});
export { playupright1 as "playUpright" }
/**
* | output |
* | --- |
* | "Player {number}" |
*
* @param {PlayerInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const player = /** @type {((inputs: PlayerInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<PlayerInputs, { locale?: "en" | "es" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.player(inputs)
	return __en.player(inputs)
});
/**
* | output |
* | --- |
* | "Press a key…" |
*
* @param {Presskey1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const presskey1 = /** @type {((inputs?: Presskey1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Presskey1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.presskey1(inputs)
	return __en.presskey1(inputs)
});
export { presskey1 as "pressKey" }
/**
* | output |
* | --- |
* | "Put them back" |
*
* @param {Putback1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const putback1 = /** @type {((inputs?: Putback1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Putback1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.putback1(inputs)
	return __en.putback1(inputs)
});
export { putback1 as "putBack" }
/**
* | output |
* | --- |
* | "Put the controls back" |
*
* @param {Putcontrolsback2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const putcontrolsback2 = /** @type {((inputs?: Putcontrolsback2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Putcontrolsback2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.putcontrolsback2(inputs)
	return __en.putcontrolsback2(inputs)
});
export { putcontrolsback2 as "putControlsBack" }
/**
* | output |
* | --- |
* | "Resume" |
*
* @param {ResumeInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const resume = /** @type {((inputs?: ResumeInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<ResumeInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.resume(inputs)
	return __en.resume(inputs)
});
/**
* | output |
* | --- |
* | "Your save is here now." |
*
* @param {Savebroughtin2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const savebroughtin2 = /** @type {((inputs?: Savebroughtin2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Savebroughtin2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.savebroughtin2(inputs)
	return __en.savebroughtin2(inputs)
});
export { savebroughtin2 as "saveBroughtIn" }
/**
* | output |
* | --- |
* | "That file isn't a save this game can use. Your saves are as they were." |
*
* @param {Savenotread2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const savenotread2 = /** @type {((inputs?: Savenotread2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Savenotread2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.savenotread2(inputs)
	return __en.savenotread2(inputs)
});
export { savenotread2 as "saveNotRead" }
/**
* | output |
* | --- |
* | "From a newer version of the game" |
*
* @param {Savetoonew2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const savetoonew2 = /** @type {((inputs?: Savetoonew2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Savetoonew2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.savetoonew2(inputs)
	return __en.savetoonew2(inputs)
});
export { savetoonew2 as "saveTooNew" }
/**
* | output |
* | --- |
* | "Your saves" |
*
* @param {SavesInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const saves = /** @type {((inputs?: SavesInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SavesInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.saves(inputs)
	return __en.saves(inputs)
});
/**
* | output |
* | --- |
* | "Scroll down" |
*
* @param {Scrolldown1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const scrolldown1 = /** @type {((inputs?: Scrolldown1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Scrolldown1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.scrolldown1(inputs)
	return __en.scrolldown1(inputs)
});
export { scrolldown1 as "scrollDown" }
/**
* | output |
* | --- |
* | "Scroll left" |
*
* @param {Scrollleft1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const scrollleft1 = /** @type {((inputs?: Scrollleft1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Scrollleft1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.scrollleft1(inputs)
	return __en.scrollleft1(inputs)
});
export { scrollleft1 as "scrollLeft" }
/**
* | output |
* | --- |
* | "Scroll right" |
*
* @param {Scrollright1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const scrollright1 = /** @type {((inputs?: Scrollright1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Scrollright1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.scrollright1(inputs)
	return __en.scrollright1(inputs)
});
export { scrollright1 as "scrollRight" }
/**
* | output |
* | --- |
* | "Two-finger scroll" |
*
* @param {Scrolltwofingers2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const scrolltwofingers2 = /** @type {((inputs?: Scrolltwofingers2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Scrolltwofingers2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.scrolltwofingers2(inputs)
	return __en.scrolltwofingers2(inputs)
});
export { scrolltwofingers2 as "scrollTwoFingers" }
/**
* | output |
* | --- |
* | "Scroll up" |
*
* @param {Scrollup1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const scrollup1 = /** @type {((inputs?: Scrollup1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Scrollup1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.scrollup1(inputs)
	return __en.scrollup1(inputs)
});
export { scrollup1 as "scrollUp" }
/**
* | output |
* | --- |
* | "See the code" |
*
* @param {Seethecode2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const seethecode2 = /** @type {((inputs?: Seethecode2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Seethecode2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.seethecode2(inputs)
	return __en.seethecode2(inputs)
});
export { seethecode2 as "seeTheCode" }
/**
* | output |
* | --- |
* | "Settings" |
*
* @param {SettingsInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const settings = /** @type {((inputs?: SettingsInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SettingsInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.settings(inputs)
	return __en.settings(inputs)
});
/**
* | output |
* | --- |
* | "Big" |
*
* @param {Sizebig1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const sizebig1 = /** @type {((inputs?: Sizebig1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sizebig1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.sizebig1(inputs)
	return __en.sizebig1(inputs)
});
export { sizebig1 as "sizeBig" }
/**
* | output |
* | --- |
* | "Biggest" |
*
* @param {Sizebiggest1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const sizebiggest1 = /** @type {((inputs?: Sizebiggest1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sizebiggest1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.sizebiggest1(inputs)
	return __en.sizebiggest1(inputs)
});
export { sizebiggest1 as "sizeBiggest" }
/**
* | output |
* | --- |
* | "Normal" |
*
* @param {Sizenormal1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const sizenormal1 = /** @type {((inputs?: Sizenormal1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sizenormal1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.sizenormal1(inputs)
	return __en.sizenormal1(inputs)
});
export { sizenormal1 as "sizeNormal" }
/**
* | output |
* | --- |
* | "Small" |
*
* @param {Sizesmall1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const sizesmall1 = /** @type {((inputs?: Sizesmall1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sizesmall1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.sizesmall1(inputs)
	return __en.sizesmall1(inputs)
});
export { sizesmall1 as "sizeSmall" }
/**
* | output |
* | --- |
* | "Tap or press any key to skip" |
*
* @param {SkipInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const skip = /** @type {((inputs?: SkipInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SkipInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.skip(inputs)
	return __en.skip(inputs)
});
/**
* | output |
* | --- |
* | "Save {number}" |
*
* @param {SlotInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const slot = /** @type {((inputs: SlotInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SlotInputs, { locale?: "en" | "es" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.slot(inputs)
	return __en.slot(inputs)
});
/**
* | output |
* | --- |
* | "Smaller" |
*
* @param {SmallerInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const smaller = /** @type {((inputs?: SmallerInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SmallerInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.smaller(inputs)
	return __en.smaller(inputs)
});
/**
* | output |
* | --- |
* | "Sound" |
*
* @param {SoundInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const sound = /** @type {((inputs?: SoundInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SoundInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.sound(inputs)
	return __en.sound(inputs)
});
/**
* | output |
* | --- |
* | "Helper sounds" |
*
* @param {Soundcues1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const soundcues1 = /** @type {((inputs?: Soundcues1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Soundcues1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.soundcues1(inputs)
	return __en.soundcues1(inputs)
});
export { soundcues1 as "soundCues" }
/**
* | output |
* | --- |
* | "Stay here" |
*
* @param {StayInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const stay = /** @type {((inputs?: StayInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<StayInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.stay(inputs)
	return __en.stay(inputs)
});
/**
* | output |
* | --- |
* | "Left {left}, right {right}, up {up}, down {down}" |
*
* @param {Stickkeys1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const stickkeys1 = /** @type {((inputs: Stickkeys1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stickkeys1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.stickkeys1(inputs)
	return __en.stickkeys1(inputs)
});
export { stickkeys1 as "stickKeys" }
/**
* | output |
* | --- |
* | "Tap to try" |
*
* @param {Taptotry2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const taptotry2 = /** @type {((inputs?: Taptotry2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Taptotry2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.taptotry2(inputs)
	return __en.taptotry2(inputs)
});
export { taptotry2 as "tapToTry" }
/**
* | output |
* | --- |
* | "Big" |
*
* @param {Textbig1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const textbig1 = /** @type {((inputs?: Textbig1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Textbig1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.textbig1(inputs)
	return __en.textbig1(inputs)
});
export { textbig1 as "textBig" }
/**
* | output |
* | --- |
* | "Bigger" |
*
* @param {Textbigger1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const textbigger1 = /** @type {((inputs?: Textbigger1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Textbigger1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.textbigger1(inputs)
	return __en.textbigger1(inputs)
});
export { textbigger1 as "textBigger" }
/**
* | output |
* | --- |
* | "Normal" |
*
* @param {Textnormal1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const textnormal1 = /** @type {((inputs?: Textnormal1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Textnormal1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.textnormal1(inputs)
	return __en.textnormal1(inputs)
});
export { textnormal1 as "textNormal" }
/**
* | output |
* | --- |
* | "Bigger text" |
*
* @param {Textsize1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const textsize1 = /** @type {((inputs?: Textsize1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Textsize1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.textsize1(inputs)
	return __en.textsize1(inputs)
});
export { textsize1 as "textSize" }
/**
* | output |
* | --- |
* | "Today" |
*
* @param {TodayInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const today = /** @type {((inputs?: TodayInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<TodayInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.today(inputs)
	return __en.today(inputs)
});
/**
* | output |
* | --- |
* | "Try again" |
*
* @param {Tryagain1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const tryagain1 = /** @type {((inputs?: Tryagain1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tryagain1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.tryagain1(inputs)
	return __en.tryagain1(inputs)
});
export { tryagain1 as "tryAgain" }
/**
* | output |
* | --- |
* | "Turn your screen sideways" |
*
* @param {Turnsideways1Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const turnsideways1 = /** @type {((inputs?: Turnsideways1Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Turnsideways1Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.turnsideways1(inputs)
	return __en.turnsideways1(inputs)
});
export { turnsideways1 as "turnSideways" }
/**
* | output |
* | --- |
* | "This game fits a wide screen best." |
*
* @param {Turnsidewaysbody2Inputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
const turnsidewaysbody2 = /** @type {((inputs?: Turnsidewaysbody2Inputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Turnsidewaysbody2Inputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.turnsidewaysbody2(inputs)
	return __en.turnsidewaysbody2(inputs)
});
export { turnsidewaysbody2 as "turnSidewaysBody" }
/**
* | output |
* | --- |
* | "You did it!" |
*
* @param {WinInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const win = /** @type {((inputs?: WinInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<WinInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.win(inputs)
	return __en.win(inputs)
});
/**
* | output |
* | --- |
* | "Yes" |
*
* @param {YesInputs} inputs
* @param {{ locale?: "en" | "es" }} options
* @returns {LocalizedString}
*/
export const yes = /** @type {((inputs?: YesInputs, options?: { locale?: "en" | "es" }) => LocalizedString) & import('../runtime.js').MessageMetadata<YesInputs, { locale?: "en" | "es" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "es") return __es.yes(inputs)
	return __en.yes(inputs)
});