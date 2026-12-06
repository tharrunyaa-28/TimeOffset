export class PlayingState {
  constructor({ titleScreen, playingScreen, backButton }) {
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.backButton = backButton;
  }

  enter() {
    this.titleScreen.hidden = true;
    this.playingScreen.hidden = false;
    this.backButton.focus();
  }
}
