export class AudioManager {
    constructor() {
        this.audio = new Audio();
        this.musicStarted = false;
        this.muted = false;
        try {
            this.audio.setMusicVolume(0.16);
            this.audio.setSoundVolume(0.52);
        } catch (e) {
            this.muted = true;
        }
    }

    play(name, volumeScale) {
        if (this.muted) return;
        try {
            this.audio.playSound("sound/" + name + ".wav");
        } catch (e) {
            // Sound is optional on machines without an audio device.
        }
    }

    startMusic(force) {
        if (this.muted) return;
        if (this.musicStarted && !force) return;
        try {
            this.audio.stopMusic();
            this.audio.playMusic("sound/music.wav");
            this.musicStarted = true;
        } catch (e) {
            this.muted = true;
        }
    }

    stopMusic() {
        try {
            this.audio.stopMusic();
        } catch (e) {
            // Ignore audio backend errors.
        }
        this.musicStarted = false;
    }

    playOne(name) {
        if (this.muted) return;
        try {
            this.audio.playMusicOne("sound/" + name + ".wav");
        } catch (e) {
            // Ignore audio backend errors.
        }
    }
}
