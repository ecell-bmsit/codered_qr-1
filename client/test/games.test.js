import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,input,step} from '../src/games/games.js';

test('snake ignores reversals, grows on fruit and stops at the wall',()=>{
  const s=createGame('snake');
  s.food=211;
  input(s,'left');
  step(s,.18);
  assert.equal(s.body[0],211);
  assert.equal(s.score,1);
  assert.equal(s.body.length,10);
  for(let i=0;i<10;i++)step(s,.18);
  assert.equal(s.end,'Game over');
});

test('ping pong returns paddle hits and ends at five points',()=>{
  const s=createGame('pong');
  Object.assign(s,{x:220,y:356,vy:240,wait:0});
  step(s,1/120);
  assert.ok(s.vy<0);
  Object.assign(s,{score:4,y:-8});
  step(s,1/120);
  assert.equal(s.score,5);
  assert.equal(s.end,'You win!');
});

test('brick breaker clears a wall or runs out of lives',()=>{
  const s=createGame('bricks');
  Object.assign(s,{bricks:[s.bricks[0]],x:26,y:65,wait:0});
  step(s,1/120);
  assert.equal(s.score,1);
  assert.equal(s.end,'Wall cleared!');
  const loss=createGame('bricks');
  for(let i=0;i<3;i++){
    Object.assign(loss,{y:414,wait:0});
    step(loss,1/120);
  }
  assert.equal(loss.end,'Game over');
});

test('meteor dodge counts passed rocks once and detects a hit',()=>{
  const s=createGame('dodge');
  s.rocks=[{x:55,y:425,r:15,speed:100}];
  step(s,1/120);
  step(s,1/120);
  assert.equal(s.score,1);
  s.rocks.push({x:s.player,y:356,r:15,speed:100});
  step(s,1/120);
  assert.equal(s.end,'Game over');
});

test('memory ignores double taps, hides mismatches and finishes with eight pairs',()=>{
  const s=createGame('memory');
  input(s,0);input(s,0);
  assert.equal(s.flipped.length,1);
  input(s,s.deck.findIndex(v=>v!==s.deck[0]));
  step(s,1);
  assert.equal(s.flipped.length,0);
  for(let i=0;i<8;i++){
    input(s,s.deck.indexOf(i));input(s,s.deck.lastIndexOf(i));
  }
  assert.equal(s.score,9);
  assert.equal(s.end,'All pairs found!');
});
