import { GAME_CONFIG } from "../config.js";

export class PlayingState {
  constructor({ titleScreen, playingScreen, player }) {
    this.titleScreen = titleScreen;
    this.playingScreen = playingScreen;
    this.player = player;
  }

  enter() {
    this.titleScreen.hidden = true;
    this.playingScreen.hidden = false;
    this.playingScreen.focus({ preventScroll: true });
  }

  update(deltaTime, context) {
    this.player.update(deltaTime, context.input);
    if (context.input.wasKeyPressed(GAME_CONFIG.controls.interact)) {
      this.player.interactWith(GAME_CONFIG.interaction.timeControl);
    }
  }

  render(renderer) {
    this.player.render(renderer);
  }
}
