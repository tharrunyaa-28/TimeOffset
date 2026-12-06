export class TitleState {
  constructor({ titleScreen, playingScreen }) {
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
  }

  enter() {
    this.titleScreen.hidden = false;
    this.playingScreen.hidden = true;
  }
}
