import { beforeEach, describe, expect, it } from "vitest";
import {
  loadRecentRooms,
  parseRoomInput,
  recordRecentRoom,
  RECENT_ROOMS_MAX,
  removeRecentRoom,
} from "./recentRooms";

describe("이 기기에서 들어간 방", () => {
  beforeEach(() => window.localStorage.clear());

  it("들어간 순서대로 최근 것이 앞, 같은 방은 하나만", () => {
    recordRecentRoom("aaa", "동기 모임", 1);
    recordRecentRoom("bbb", "송년회", 2);
    recordRecentRoom("aaa", "동기 모임", 3);
    expect(loadRecentRooms().map((r) => r.id)).toEqual(["aaa", "bbb"]);
  });

  it("최대 개수를 넘으면 오래된 것부터 빠짐", () => {
    for (let i = 0; i < RECENT_ROOMS_MAX + 3; i += 1) recordRecentRoom(`room${i}`, "", i);
    const list = loadRecentRooms();
    expect(list).toHaveLength(RECENT_ROOMS_MAX);
    expect(list[0].id).toBe(`room${RECENT_ROOMS_MAX + 2}`);
  });

  it("목록에서 지우기, 깨진 저장값은 빈 목록", () => {
    recordRecentRoom("aaa", "", 1);
    removeRecentRoom("aaa");
    expect(loadRecentRooms()).toEqual([]);
    window.localStorage.setItem("meeting-app:recent-rooms", "{broken");
    expect(loadRecentRooms()).toEqual([]);
  });
});

describe("붙여 넣은 링크·방 ID 해석", () => {
  it("방 ID, 링크, 카톡 문구째 복사 모두 허용", () => {
    expect(parseRoomInput(" k7m2xq9pbd ")).toBe("k7m2xq9pbd");
    expect(parseRoomInput("https://meeting-app-orpin.vercel.app/join/k7m2xq9pbd")).toBe("k7m2xq9pbd");
    expect(parseRoomInput("[동기 모임]\nhttps://x.app/room/abc123?x=1")).toBe("abc123");
  });

  it("방 ID가 아니면 null", () => {
    expect(parseRoomInput("")).toBe(null);
    expect(parseRoomInput("동기 모임")).toBe(null);
    expect(parseRoomInput("https://x.app/")).toBe(null);
  });
});
