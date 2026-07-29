import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { createInitialData, STORAGE_KEY } from "../routine-core.js";

test("main screen renders and a routine can be completed and undone", async () => {
  const window = new Window({ url: "http://localhost/" });
  window.document.body.innerHTML = `
    <div id="app"></div>
    <div id="celebration"></div>
  `;
  const initial = createInitialData();
  initial.settings.effectLevel = "off";
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  Object.defineProperty(window.navigator, "serviceWorker", {
    value: { register: async () => ({}) },
  });

  const globals = {
    window,
    document: window.document,
    navigator: window.navigator,
    localStorage: window.localStorage,
    confirm: () => true,
    alert: () => {},
    Event: window.Event,
    MouseEvent: window.MouseEvent,
    FormData: window.FormData,
    FileReader: window.FileReader,
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  }

  const nativeSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  await import(`../app.js?ui-test=${Date.now()}`);

  const heading = window.document.querySelector("h1");
  assert.equal(heading?.textContent, "今日も、自分のペースで。");
  const firstCheck = window.document.querySelector('[data-action="toggle"]');
  assert.equal(firstCheck?.getAttribute("aria-pressed"), "false");

  firstCheck.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  const completedCheck = window.document.querySelector('[data-action="toggle"]');
  assert.equal(completedCheck?.getAttribute("aria-pressed"), "true");
  assert.match(window.document.body.textContent, /20%/);

  completedCheck.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.equal(
    window.document.querySelector('[data-action="toggle"]')?.getAttribute("aria-pressed"),
    "false",
  );

  window.document
    .querySelector('[data-action="navigate"][data-view="routines"]')
    .dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.equal(window.document.querySelector("h1")?.textContent, "わたしのルーティン");

  window.document
    .querySelector('[data-action="add"]')
    .dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  const addForm = window.document.querySelector("#routine-form");
  addForm.elements.title.value = "薬を準備する";
  addForm.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.match(window.document.body.textContent, /薬を準備する/);

  const addedData = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
  const added = addedData.routines.find((routine) => routine.title === "薬を準備する");
  window.document
    .querySelector(`[data-action="edit"][data-id="${added.id}"]`)
    .dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  const editForm = window.document.querySelector("#routine-form");
  editForm.elements.title.value = "薬をケースに入れる";
  editForm.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.match(window.document.body.textContent, /薬をケースに入れる/);

  window.document
    .querySelector(`[data-action="delete"][data-id="${added.id}"]`)
    .dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.doesNotMatch(window.document.body.textContent, /薬をケースに入れる/);

  globalThis.setInterval = nativeSetInterval;
  window.close();
});
