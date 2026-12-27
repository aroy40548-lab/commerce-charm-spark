import { describe, expect, it } from "vitest";
import { eventOnNow, eventState, readEventFilms, type EventFilm } from "@/lib/eventFilms";
import { cleanContent } from "@/lib/storeContent";

const film = (o: Partial<EventFilm>): EventFilm => ({ id: "a", name: "", video: "/api/public/img/files/a.mp4", poster: "", from: "2027-11-05T00:00", to: "2027-11-08T00:00", line: "", btn: "", link: "", ...o });
const at = (v: string) => Date.parse(`${v}:00+05:30`);

describe("event films", () => {
  it("start and stop by themselves, in India time", () => {
    expect(eventState(film({}), at("2027-11-04T23:59"))).toBe("waiting");
    expect(eventState(film({}), at("2027-11-05T00:00"))).toBe("on");
    expect(eventState(film({}), at("2027-11-08T00:00"))).toBe("over");
    expect(eventOnNow([film({})], at("2027-11-09T00:00"))).toBeNull();
  });
  it("stay on without an end date", () => {
    expect(eventState(film({ to: "" }), at("2030-01-01T00:00"))).toBe("on");
  });
  it("let the one that started last win", () => {
    const list = [film({ id: "long", from: "2027-11-01T00:00", to: "2027-12-01T00:00" }), film({ id: "day", from: "2027-11-06T00:00", to: "2027-11-07T00:00" })];
    expect(eventOnNow(list, at("2027-11-06T12:00"))?.id).toBe("day");
    expect(eventOnNow(list, at("2027-11-07T12:00"))?.id).toBe("long");
  });
  it("never show without a film or with wrong dates", () => {
    expect(eventState(film({ video: "" }), at("2027-11-06T00:00"))).toBe("no-film");
    expect(eventState(film({ to: "2027-11-01T00:00" }), at("2027-11-06T00:00"))).toBe("wrong-dates");
  });
  it("drop broken or unsafe values", () => {
    expect(readEventFilms("not json")).toEqual([]);
    const [e] = readEventFilms(JSON.stringify([{ video: "javascript:alert(1)", link: "https://bad.example", from: "tomorrow" }]));
    expect(e).toMatchObject({ video: "", link: "", from: "" });
    expect(cleanContent({ "film.events": "{}" })).toEqual({});
  });
});
