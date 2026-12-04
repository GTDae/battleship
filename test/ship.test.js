import { expect, test } from "@jest/globals";
import Ship from "../src/ship.js";

test("a new ship has its length, no hits, and is afloat", () => {
  const ship = new Ship(3);
  expect(ship.length).toBe(3);
  expect(ship.hits).toBe(0);
  expect(ship.isSunk()).toBe(false);
});

test("hit() adds one hit", () => {
  const ship = new Ship(3);
  ship.hit();
  expect(ship.hits).toBe(1);
  ship.hit();
  expect(ship.hits).toBe(2);
});

test("a ship sinks when it has been hit as many times as it is long", () => {
  const ship = new Ship(2);
  ship.hit();
  expect(ship.isSunk()).toBe(false);
  ship.hit();
  expect(ship.isSunk()).toBe(true);
});

test("hitting a sunk ship changes nothing", () => {
  const ship = new Ship(1);
  ship.hit();
  ship.hit();
  expect(ship.hits).toBe(1);
  expect(ship.isSunk()).toBe(true);
});

test("a ship's length must be a whole number of at least 1", () => {
  for (const bad of [0, -2, 2.5, "3", undefined]) {
    expect(() => new Ship(bad)).toThrow("whole number");
  }
});

test("hits can only be changed through hit()", () => {
  const ship = new Ship(3);
  expect(() => {
    ship.hits = 99;
  }).toThrow();
  expect(ship.hits).toBe(0);
});
