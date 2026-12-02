/* eslint-disable */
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


export const accessibility = /** @type {(inputs: AccessibilityInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Accessibility`)
};

export const arrows = /** @type {(inputs: ArrowsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Arrows`)
};

export const askmainmenu2 = /** @type {(inputs: Askmainmenu2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Go to the main menu?`)
};

export const askmainmenubody3 = /** @type {(inputs: Askmainmenubody3Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`You will lose what you did since your last save.`)
};

export const askmainmenuyes3 = /** @type {(inputs: Askmainmenuyes3Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Go to main menu`)
};

export const autosave = /** @type {(inputs: AutosaveInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Autosave`)
};

export const back = /** @type {(inputs: BackInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Back`)
};

export const bigger = /** @type {(inputs: BiggerInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Bigger`)
};

export const buzz = /** @type {(inputs: BuzzInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Phone buzz`)
};

export const captions = /** @type {(inputs: CaptionsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Show sounds as words`)
};

export const chosen = /** @type {(inputs: ChosenInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`chosen`)
};

export const clickleft1 = /** @type {(inputs: Clickleft1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Click`)
};

export const clickmiddle1 = /** @type {(inputs: Clickmiddle1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Middle click`)
};

export const clickright1 = /** @type {(inputs: Clickright1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Right click`)
};

export const clicktotry2 = /** @type {(inputs: Clicktotry2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Click to try`)
};

export const close = /** @type {(inputs: CloseInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Close`)
};

export const _continue = /** @type {(inputs: _ContinueInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Continue`)
};

export const contrast = /** @type {(inputs: ContrastInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`More contrast`)
};

export const contrastmore1 = /** @type {(inputs: Contrastmore1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`More`)
};

export const contrastmost1 = /** @type {(inputs: Contrastmost1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Most`)
};

export const contrastnormal1 = /** @type {(inputs: Contrastnormal1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Normal`)
};

export const controls = /** @type {(inputs: ControlsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Controls`)
};

export const copysaved1 = /** @type {(inputs: Copysaved1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`A copy is on this device now.`)
};

export const credits = /** @type {(inputs: CreditsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Credits`)
};

export const done = /** @type {(inputs: DoneInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Done`)
};

export const effects = /** @type {(inputs: EffectsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Effects`)
};

export const empty = /** @type {(inputs: EmptyInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Empty`)
};

export const episodecomingsoon2 = /** @type {(inputs: Episodecomingsoon2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Coming soon. Check back later!`)
};

export const episodedone1 = /** @type {(inputs: Episodedone1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Episode finished!`)
};

export const episodenotinedition3 = /** @type {(inputs: Episodenotinedition3Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`This episode isn't in your edition of the game.`)
};

export const exportsave1 = /** @type {(inputs: Exportsave1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Save a copy to this device`)
};

export const flashingbody1 = /** @type {(inputs: Flashingbody1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`This game has flashing lights. If they can make you unwell, take care or stop playing.`)
};

export const flashingok1 = /** @type {(inputs: Flashingok1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`OK, let's play`)
};

export const flashingtitle1 = /** @type {(inputs: Flashingtitle1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Flashing lights`)
};

export const framecounter1 = /** @type {(inputs: Framecounter1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Show frame count`)
};

export const framesnow1 = /** @type {(inputs: Framesnow1Inputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.fps} frames a second · lowest ${i?.lowest}`)
};

export const fullscreen = /** @type {(inputs: FullscreenInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Full screen`)
};

export const getnewversion2 = /** @type {(inputs: Getnewversion2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Get it now`)
};

export const goon1 = /** @type {(inputs: Goon1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Go on`)
};

export const graphics = /** @type {(inputs: GraphicsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Graphics`)
};

export const graphicsauto1 = /** @type {(inputs: Graphicsauto1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Auto`)
};

export const graphicshigh1 = /** @type {(inputs: Graphicshigh1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`High`)
};

export const graphicslow1 = /** @type {(inputs: Graphicslow1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Low`)
};

export const graphicsmedium1 = /** @type {(inputs: Graphicsmedium1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Medium`)
};

export const helpbuttons1 = /** @type {(inputs: Helpbuttons1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Help with buttons`)
};

export const helpbuttonssays2 = /** @type {(inputs: Helpbuttonssays2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Tap instead of hold, bigger buttons on the screen`)
};

export const helphearing1 = /** @type {(inputs: Helphearing1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Help hearing`)
};

export const helphearingsays2 = /** @type {(inputs: Helphearingsays2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Sounds shown as words`)
};

export const helpseeing1 = /** @type {(inputs: Helpseeing1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Help seeing`)
};

export const helpseeingsays2 = /** @type {(inputs: Helpseeingsays2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Bigger words, stronger colours, menus read out loud`)
};

export const holdtap1 = /** @type {(inputs: Holdtap1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Tap instead of hold`)
};

export const importsave1 = /** @type {(inputs: Importsave1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Bring in a save`)
};

export const language = /** @type {(inputs: LanguageInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Language`)
};

export const leavefullscreen1 = /** @type {(inputs: Leavefullscreen1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Leave full screen`)
};

export const less = /** @type {(inputs: LessInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Less`)
};

export const loading = /** @type {(inputs: LoadingInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Loading`)
};

export const lose = /** @type {(inputs: LoseInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Out of time`)
};

export const mainmenu1 = /** @type {(inputs: Mainmenu1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Main menu`)
};

export const master = /** @type {(inputs: MasterInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Everything`)
};

export const more = /** @type {(inputs: MoreInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`More`)
};

export const motion = /** @type {(inputs: MotionInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Less motion`)
};

export const motionless1 = /** @type {(inputs: Motionless1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Less`)
};

export const motionnone1 = /** @type {(inputs: Motionnone1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`None`)
};

export const motionnormal1 = /** @type {(inputs: Motionnormal1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Normal`)
};

export const movebuttons1 = /** @type {(inputs: Movebuttons1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Move the on-screen buttons`)
};

export const movedown1 = /** @type {(inputs: Movedown1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Down`)
};

export const moveit1 = /** @type {(inputs: Moveit1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Move it`)
};

export const moveleft1 = /** @type {(inputs: Moveleft1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Left`)
};

export const moveright1 = /** @type {(inputs: Moveright1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Right`)
};

export const moveup1 = /** @type {(inputs: Moveup1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Up`)
};

export const music = /** @type {(inputs: MusicInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Music`)
};

export const mute = /** @type {(inputs: MuteInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Mute all sound`)
};

export const mutebutton1 = /** @type {(inputs: Mutebutton1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Mute`)
};

export const narrate = /** @type {(inputs: NarrateInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Read menus out loud`)
};

export const newgame1 = /** @type {(inputs: Newgame1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`New game`)
};

export const newversion1 = /** @type {(inputs: Newversion1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`A new version of the game is ready.`)
};

export const nextcontrol1 = /** @type {(inputs: Nextcontrol1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Next button`)
};

export const nextepisode1 = /** @type {(inputs: Nextepisode1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Next episode`)
};

export const nextepisodeis2 = /** @type {(inputs: Nextepisodeis2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Next episode:`)
};

export const nographicscard2 = /** @type {(inputs: Nographicscard2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`This device has no graphics card the game can use, so it may run slowly.`)
};

export const nomoreepisodes2 = /** @type {(inputs: Nomoreepisodes2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`That's every episode for now. Thanks for playing!`)
};

export const nothingsaved1 = /** @type {(inputs: Nothingsaved1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Nothing is saved yet.`)
};

export const off = /** @type {(inputs: OffInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Off`)
};

export const on = /** @type {(inputs: OnInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`On`)
};

export const oops = /** @type {(inputs: OopsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Something went wrong`)
};

export const oopsbody1 = /** @type {(inputs: Oopsbody1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`The game hit a problem. Your saves are safe.`)
};

export const padgone1 = /** @type {(inputs: Padgone1Inputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`${i?.player}: the controller came unplugged. Plug it back in, or play by touch or keys.`)
};

export const paused = /** @type {(inputs: PausedInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Paused`)
};

export const picklanguage1 = /** @type {(inputs: Picklanguage1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Pick your language`)
};

export const pinchin1 = /** @type {(inputs: Pinchin1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Pinch`)
};

export const pinchout1 = /** @type {(inputs: Pinchout1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Spread fingers`)
};

export const playagain1 = /** @type {(inputs: Playagain1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Play again`)
};

export const playnextepisode2 = /** @type {(inputs: Playnextepisode2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Play next episode`)
};

export const playupright1 = /** @type {(inputs: Playupright1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Play upright anyway`)
};

export const player = /** @type {(inputs: PlayerInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`Player ${i?.number}`)
};

export const presskey1 = /** @type {(inputs: Presskey1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Press a key…`)
};

export const putback1 = /** @type {(inputs: Putback1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Put them back`)
};

export const putcontrolsback2 = /** @type {(inputs: Putcontrolsback2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Put the controls back`)
};

export const resume = /** @type {(inputs: ResumeInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Resume`)
};

export const savebroughtin2 = /** @type {(inputs: Savebroughtin2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Your save is here now.`)
};

export const savenotread2 = /** @type {(inputs: Savenotread2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`That file isn't a save this game can use. Your saves are as they were.`)
};

export const savetoonew2 = /** @type {(inputs: Savetoonew2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`From a newer version of the game`)
};

export const saves = /** @type {(inputs: SavesInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Your saves`)
};

export const scrolldown1 = /** @type {(inputs: Scrolldown1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Scroll down`)
};

export const scrollleft1 = /** @type {(inputs: Scrollleft1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Scroll left`)
};

export const scrollright1 = /** @type {(inputs: Scrollright1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Scroll right`)
};

export const scrolltwofingers2 = /** @type {(inputs: Scrolltwofingers2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Two-finger scroll`)
};

export const scrollup1 = /** @type {(inputs: Scrollup1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Scroll up`)
};

export const seethecode2 = /** @type {(inputs: Seethecode2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`See the code`)
};

export const settings = /** @type {(inputs: SettingsInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Settings`)
};

export const sizebig1 = /** @type {(inputs: Sizebig1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Big`)
};

export const sizebiggest1 = /** @type {(inputs: Sizebiggest1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Biggest`)
};

export const sizenormal1 = /** @type {(inputs: Sizenormal1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Normal`)
};

export const sizesmall1 = /** @type {(inputs: Sizesmall1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Small`)
};

export const skip = /** @type {(inputs: SkipInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Tap or press any key to skip`)
};

export const slot = /** @type {(inputs: SlotInputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`Save ${i?.number}`)
};

export const smaller = /** @type {(inputs: SmallerInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Smaller`)
};

export const sound = /** @type {(inputs: SoundInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Sound`)
};

export const soundcues1 = /** @type {(inputs: Soundcues1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Helper sounds`)
};

export const stay = /** @type {(inputs: StayInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Stay here`)
};

export const stickkeys1 = /** @type {(inputs: Stickkeys1Inputs) => LocalizedString} */ (i) => {
	return /** @type {LocalizedString} */ (`Left ${i?.left}, right ${i?.right}, up ${i?.up}, down ${i?.down}`)
};

export const taptotry2 = /** @type {(inputs: Taptotry2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Tap to try`)
};

export const textbig1 = /** @type {(inputs: Textbig1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Big`)
};

export const textbigger1 = /** @type {(inputs: Textbigger1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Bigger`)
};

export const textnormal1 = /** @type {(inputs: Textnormal1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Normal`)
};

export const textsize1 = /** @type {(inputs: Textsize1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Bigger text`)
};

export const today = /** @type {(inputs: TodayInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Today`)
};

export const tryagain1 = /** @type {(inputs: Tryagain1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Try again`)
};

export const turnsideways1 = /** @type {(inputs: Turnsideways1Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Turn your screen sideways`)
};

export const turnsidewaysbody2 = /** @type {(inputs: Turnsidewaysbody2Inputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`This game fits a wide screen best.`)
};

export const win = /** @type {(inputs: WinInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`You did it!`)
};

export const yes = /** @type {(inputs: YesInputs) => LocalizedString} */ () => {
	return /** @type {LocalizedString} */ (`Yes`)
};