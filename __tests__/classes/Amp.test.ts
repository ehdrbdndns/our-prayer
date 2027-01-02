/**
 * 테스트 설계:
 * 1) 파일이 다 읽힌 뒤에만 turnOn이 끝나고, 실패하면 false를 주고 모두 정리하는지 검증한다.
 * 2) 배경음악을 끌 때 무음 파일이 먼저 재생되는지 검증한다. (백그라운드에서 앱이 멈추지 않게 하는 장치)
 * 3) 음성·효과음이 나오는 동안 배경음악이 작아졌다가 끝나면 돌아오는지 검증한다.
 * 4) 시간을 옮기면 음성 파일의 길이에 맞게 이어 재생하는지 검증한다.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Amp from "@/classes/Amp";
import { ASYNC_AUDIO_KEY } from "@/storage/asyncStorageKeys";
import type { LectureAudioType } from "@/utils/dataType";

type Status = { isLoaded?: boolean; playing?: boolean; didJustFinish?: boolean; error?: string | null };
type MockPlayer = ReturnType<typeof createMockPlayer>;

const mockPlayers: MockPlayer[] = [];
const mockLog: string[] = [];
let mockLoadError: string | null = null;

const createMockPlayer = (source: number | { uri: string }) => {
  const listeners = new Set<(status: Status) => void>();
  const name = typeof source === "number" ? "module" : source.uri.split("/").pop()!;
  const player = {
    name, isLoaded: false, playing: false, loop: false, volume: 1, duration: 10, position: 0, released: false,
    addListener: (_: string, listener: (status: Status) => void) => {
      listeners.add(listener);
      return { remove: () => { listeners.delete(listener); } };
    },
    emit: (status: Status) => [...listeners].forEach((listener) => listener({ error: null, ...status })),
    play: () => { player.playing = true; mockLog.push(`play ${name}`); },
    pause: () => { player.playing = false; mockLog.push(`pause ${name}`); },
    seekTo: async (seconds: number) => { player.position = seconds; },
    remove: jest.fn(),
    release: () => { player.released = true; },
  };
  return player;
};

jest.mock("expo-audio", () => ({
  createAudioPlayer: (source: number | { uri: string }) => {
    const player = createMockPlayer(source);
    mockPlayers.push(player);
    setTimeout(() => {
      if (mockLoadError) {
        player.emit({ isLoaded: false, error: mockLoadError });
        return;
      }
      player.isLoaded = true;
      player.emit({ isLoaded: true });
    }, 0);
    return player;
  },
}));
jest.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///docs/",
  getInfoAsync: async () => ({ exists: true }),
}));
jest.mock("@react-native-async-storage/async-storage", () => (
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
));

const audios = [
  { lecture_audio_id: "v1", start_time: 5 },
  { lecture_audio_id: "v2", start_time: 30 },
] as unknown as LectureAudioType[];

const find = (name: string) => mockPlayers.find((player) => player.name === name)!;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const setup = async () => {
  const amp = new Amp("lecture", audios, { effectSources: { bell: { kind: "storage-key", storageKey: "bell" } } });
  const isOn = await amp.turnOn();
  return { amp, isOn, bgm: find("bgm.mp3"), silent: mockPlayers[1], v1: find("v1.mp3"), v2: find("v2.mp3"), bell: find("bell.mp3") };
};

beforeEach(async () => {
  mockPlayers.length = 0;
  mockLog.length = 0;
  mockLoadError = null;
  await AsyncStorage.multiSet([
    [ASYNC_AUDIO_KEY("lecture"), "bgm.mp3"], [ASYNC_AUDIO_KEY("v1"), "v1.mp3"], [ASYNC_AUDIO_KEY("v2"), "v2.mp3"], ["bell", "bell.mp3"],
  ]);
});

it("켜면 배경음악만 반복 재생하고, 끄면 모든 파일을 정리한다", async () => {
  const { amp, isOn, bgm, silent, v1 } = await setup();

  expect(isOn).toBe(true);
  expect([bgm.playing, bgm.loop]).toEqual([true, true]);
  expect([silent.playing, silent.loop]).toEqual([false, true]);
  expect([v1.playing, v1.loop]).toEqual([false, false]);

  await amp.turnOff();
  expect(mockPlayers.every((player) => player.released && !player.playing)).toBe(true);
});

it("파일을 읽지 못하면 false를 주고 정리한다", async () => {
  mockLoadError = "broken";
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

  expect(await new Amp("lecture", audios).turnOn()).toBe(false);
  expect(mockPlayers.every((player) => player.released)).toBe(true);
  consoleError.mockRestore();
});

it("배경음악을 끌 때 무음 파일을 먼저 재생하고, 켤 때는 배경음악을 먼저 재생한다", async () => {
  const { amp, bgm, silent } = await setup();

  mockLog.length = 0;
  await amp.pauseBgm();
  expect(mockLog).toEqual(["play module", "pause bgm.mp3"]);
  await amp.resumeAudio();
  expect([bgm.playing, silent.playing]).toEqual([false, true]);

  mockLog.length = 0;
  await amp.playBgm();
  expect(mockLog).toEqual(["play bgm.mp3", "pause module"]);
});

it("음성이 나오는 동안 배경음악을 줄이고, 끝난 음성은 다시 재생하지 않는다", async () => {
  const { amp, bgm, v1 } = await setup();

  await amp.playVoiceBy(4);
  expect(v1.playing).toBe(false);
  await amp.playVoiceBy(5);
  expect([v1.playing, bgm.volume]).toEqual([true, 0.2]);

  v1.playing = false;
  v1.emit({ didJustFinish: true, playing: false });
  await flush();
  expect(bgm.volume).toBe(1);

  await amp.pause();
  await amp.resumeAudio();
  expect([v1.playing, bgm.playing]).toEqual([false, true]);
});

it("일시정지했다가 다시 재생하면 듣던 음성이 이어진다", async () => {
  const { amp, bgm, v1 } = await setup();

  await amp.playVoiceBy(5);
  await amp.pause();
  expect([v1.playing, bgm.playing]).toEqual([false, false]);
  await amp.resumeAudio();
  expect([v1.playing, bgm.playing]).toEqual([true, true]);
});

it("시스템이 멈춘 배경음악은 다음 음성 때 다시 재생하고, 사용자가 멈춘 것은 그대로 둔다", async () => {
  const { amp, bgm } = await setup();

  bgm.playing = false; // 이어폰을 뺐을 때처럼 앱 밖에서 멈춘 상태
  await amp.playVoiceBy(5);
  expect([bgm.playing, bgm.volume]).toEqual([true, 0.2]);

  await amp.pause();
  await amp.adjustVoiceBy(15);
  expect(bgm.playing).toBe(false);

  await amp.resumeAudio();
  await amp.pauseBgm();
  await amp.playVoiceBy(5);
  expect(bgm.playing).toBe(false);
});

it("시간을 옮기면 그 시간의 음성을 알맞은 위치에서 재생한다", async () => {
  const { amp, bgm, v1, v2 } = await setup();

  await amp.adjustVoiceBy(33);
  expect([v2.playing, v2.position, v1.playing, bgm.volume]).toEqual([true, 3, false, 0.2]);

  await amp.adjustVoiceBy(15); // v1은 5~15초
  expect([v1.playing, v2.playing, v2.position, bgm.volume]).toEqual([false, false, 0, 1]);
});

it("효과음은 끝난 뒤 다시 재생할 수 있고, 멈추면 배경음악 크기가 돌아온다", async () => {
  const { amp, bgm, bell } = await setup();

  expect(await amp.playEffect("bell")).toBe(true);
  expect([bell.playing, bgm.volume]).toEqual([true, 0.2]);

  bell.playing = false;
  bell.position = 10;
  bell.emit({ didJustFinish: true, playing: false });
  await flush();
  expect(bgm.volume).toBe(1);

  await amp.playEffect("bell");
  expect([bell.playing, bell.position]).toEqual([true, 0]);
  await amp.stopEffect("bell");
  expect([bell.playing, bgm.volume]).toEqual([false, 1]);
  expect(await amp.playEffect("none")).toBe(false);
});
