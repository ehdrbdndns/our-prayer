import { AudioPlayer, AudioSource, AudioStatus, createAudioPlayer } from "expo-audio";

type LoadOption = { shouldPlay: boolean; isLooping: boolean };
type StatusListener = (status: AudioStatus) => void;

const STATUS_EVENT = "playbackStatusUpdate";
const LOAD_TIMEOUT_MS = 15000;

/** expo-audio starts loading in the background, so wait until the file is ready or has failed. */
const waitUntilLoaded = (player: AudioPlayer) =>
  new Promise<void>((resolve, reject) => {
    if (player.isLoaded) {
      resolve();
      return;
    }

    const finish = (error?: Error) => {
      clearTimeout(timeoutId);
      subscription.remove();
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    };

    const subscription = player.addListener(STATUS_EVENT, (status) => {
      if (status.error) {
        finish(new Error(status.error));
      } else if (status.isLoaded) {
        finish();
      }
    });
    const timeoutId = setTimeout(() => finish(new Error("Audio loading timed out")), LOAD_TIMEOUT_MS);
  });

const releasePlayer = (player: AudioPlayer) => {
  // remove() alone does not stop playback on iOS, and release() frees the native player right away.
  player.pause();
  player.remove();
  player.release();
};

/** One loaded audio file. Calls after unload() are ignored. */
export default class Sound {
  private player: AudioPlayer | null;
  private isFinished = false;
  private statusListener: StatusListener | null = null;
  private subscription: { remove: () => void };

  private constructor(player: AudioPlayer) {
    this.player = player;
    this.subscription = player.addListener(STATUS_EVENT, (status) => {
      if (!this.player) {
        return;
      }
      if (status.didJustFinish) {
        this.isFinished = true;
      }
      this.statusListener?.(status);
    });
  }

  static async load(source: AudioSource, { shouldPlay, isLooping }: LoadOption): Promise<Sound> {
    const player = createAudioPlayer(source);

    try {
      player.loop = isLooping;
      await waitUntilLoaded(player);
    } catch (e) {
      releasePlayer(player);
      throw e;
    }

    const sound = new Sound(player);
    if (shouldPlay) {
      await sound.play();
    }
    return sound;
  }

  get isPlaying(): boolean {
    return this.player?.playing ?? false;
  }

  /** Length in seconds. 0 when unknown. */
  get duration(): number {
    return this.player?.duration ?? 0;
  }

  setStatusListener(listener: StatusListener | null) {
    this.statusListener = listener;
  }

  setVolume(volume: number) {
    if (this.player) {
      this.player.volume = volume;
    }
  }

  /** Plays from the current position, or from the start when the file has already ended. */
  async play() {
    if (this.isFinished) {
      await this.seekTo(0);
    }
    this.player?.play();
  }

  pause() {
    this.player?.pause();
  }

  async seekTo(seconds: number) {
    this.isFinished = false;
    await this.player?.seekTo(seconds);
  }

  async stop() {
    this.pause();
    await this.seekTo(0);
  }

  async replay() {
    await this.stop();
    await this.play();
  }

  unload() {
    if (!this.player) {
      return;
    }

    const player = this.player;
    this.player = null;
    this.statusListener = null;
    this.subscription.remove();
    releasePlayer(player);
  }
}
