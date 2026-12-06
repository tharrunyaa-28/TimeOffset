export class TitleState {
  constructor({ titleScreen, playingScreen, hud = null, overlayScreens = [] }) {
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.hud = hud;
    this.overlayScreens = overlayScreens;
  }

  enter() {
    this.titleScreen.hidden = false;
    this.playingScreen.hidden = true;
    this.hud?.hide();
    for (const screen of this.overlayScreens) screen.hidden = true;
  }

  exit() {
    this.titleScreen.hidden = true;
  }
}
