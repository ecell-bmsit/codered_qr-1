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

test('brick breaker scores hits, adds a new row and ends on a miss or a low wall',()=>{
  const s=createGame('bricks');
  const brick=s.bricks[0];
  Object.assign(s,{bricks:[brick],x:brick.x+20,y:brick.y+28,wait:0});
  step(s,1/120);
  assert.equal(s.score,1);
  assert.equal(s.bricks.length,0);
  assert.ok(s.vy>0);
  step(s,1/120);
  assert.equal(s.bricks.length,8);
  assert.equal(s.end,'');

  Object.assign(s,{y:414,wait:0});
  step(s,1/120);
  assert.equal(s.end,'Game over');

  const wall=createGame('bricks');
  Object.assign(wall,{wait:0,next:0});
  wall.bricks[0].y=296;
  step(wall,1/120);
  assert.equal(wall.end,'The wall reached you');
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
