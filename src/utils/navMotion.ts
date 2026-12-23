import { currentMotionLevel } from './motion';
import { NAV_FEEL, stepSpring, type Spring } from './navSize';

/*
 * Draws the bottom bar's size, straight on the element: no React render, and no style change
 * outside the bar. One spring does the following, the return and the bounce, so they run into each
 * other without a stop. A second one adds the little growth under a finger.
 */

/** Follows the page closely, only smoothing out its steps. */
const FOLLOW = { pull: 45, damping: 1 };
/** How quickly it goes back to full size. */
const RETURN_PULL = 15;
/** The bounce fades out towards this, so it never leaves the screen. */
const MOST = NAV_FEEL.bigger / (1 - NAV_FEEL.smallest);
const TOUCH = { pull: 24, damping: 1 };

let size: Spring = { value: 0, speed: 0 };
let touch: Spring = { value: 0, speed: 0 };
let target = 0;
let touched = 0;
let strength = 0;
let frame = 0;
let last = 0;
let bar: HTMLElement | null = null;

function draw(): void {
  if (!bar?.isConnected) bar = document.querySelector<HTMLElement>('.bottom-nav__inner');
  if (!bar) return;
  // 0 to 1: how much of the strongest bounce shows.
  const over = Math.tanh(Math.max(0, -size.value) / MOST);
  const scale = 1 - (1 - NAV_FEEL.smallest) * Math.max(0, size.value) + NAV_FEEL.bigger * Math.min(1, over + Math.max(0, touch.value));
  bar.style.scale = Math.abs(scale - 1) < 0.0005 ? '' : scale.toFixed(4);
  bar.style.translate = over < 0.005 ? '' : `0 ${(-NAV_FEEL.lift * over).toFixed(2)}px`;
}

const atRest = (spring: Spring, goal: number) => Math.abs(spring.value - goal) < 0.002 && Math.abs(spring.speed) < 0.02;

function tick(now: number): void {
  const ms = Math.min(64, Math.max(1, now - last));
  last = now;
  const back = target === 0;
  size = back
    ? stepSpring(size, 0, RETURN_PULL, NAV_FEEL.settleGentle + (NAV_FEEL.settleHard - NAV_FEEL.settleGentle) * strength, ms)
    : stepSpring(size, target, FOLLOW.pull, FOLLOW.damping, ms);
  touch = stepSpring(touch, touched, TOUCH.pull, TOUCH.damping, ms);
  const done = atRest(size, target) && atRest(touch, touched);
  if (done) {
    size = { value: target, speed: 0 };
    touch = { value: touched, speed: 0 };
  }
  draw();
  frame = done ? 0 : window.requestAnimationFrame(tick);
}

function start(): void {
  if (currentMotionLevel() !== 'full') {
    window.cancelAnimationFrame(frame);
    frame = 0;
    size = { value: 0, speed: 0 };
    touch = { value: 0, speed: 0 };
    draw();
    return;
  }
  if (frame) return;
  last = performance.now();
  frame = window.requestAnimationFrame(tick);
}

/** 0 is the full bar, 1 the smallest. */
export function setNavSize(next: number): void {
  if (next === target) return;
  target = next;
  strength = 0;
  start();
}

/** The page ran into its end: back to full size, with a bounce as strong as the arrival (0 to 1). */
export function bounceNav(hardness: number): void {
  target = 0;
  strength = hardness;
  size = { value: size.value, speed: Math.min(0, size.speed) - NAV_FEEL.kick * hardness };
  start();
}

/** A finger is on the bar, or left it. */
export function setNavTouched(on: boolean): void {
  touched = on ? 1 : 0;
  start();
}
