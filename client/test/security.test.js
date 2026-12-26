import test from 'node:test';
import assert from 'node:assert/strict';
import {coderedBadgeNumber,venturexBadgeNumber,volunteerCardCode} from '../src/printedQr.js';
import {readVenturexCache,rememberVenturexHome} from '../src/venturexCache.js';

test('badge URLs require the portal origin',()=>{
  globalThis.window={location:{origin:'https://portal.example'}};
  assert.equal(coderedBadgeNumber('CR26001'),'CR26001');
  assert.equal(coderedBadgeNumber('/qr/CR26001'),'CR26001');
  assert.equal(coderedBadgeNumber('https://portal.example/qr/CR26001'),'CR26001');
  assert.equal(coderedBadgeNumber('https://other.example/qr/CR26001'),null);
  assert.equal(venturexBadgeNumber('https://other.example/venturex/qr/VX26001'),null);
  assert.equal(volunteerCardCode('vol001'),'vol001');
  assert.equal(volunteerCardCode('VOL070'),'vol070');
  assert.equal(volunteerCardCode('/volunteer/qr/vol012'),'vol012');
  assert.equal(volunteerCardCode('https://portal.example/volunteer/qr/vol012'),'vol012');
  assert.equal(volunteerCardCode('https://other.example/volunteer/qr/vol012'),null);
  assert.equal(volunteerCardCode('vol000'),null);
  assert.equal(volunteerCardCode('vol071'),null);
  assert.equal(volunteerCardCode('CR26001'),null);
});

test('printed badges scan from either portal address',()=>{
  const portals=['https://ecell-bmsit-events.vercel.app','https://codered-portal.vercel.app'];
  for(const open of [...portals,'http://localhost:5173']){
    globalThis.window={location:{origin:open}};
    for(const printed of portals){
      assert.equal(coderedBadgeNumber(`${printed}/qr/CR26001`),'CR26001');
      assert.equal(venturexBadgeNumber(`${printed}/venturex/qr/VX26001`),'VX26001');
      assert.equal(volunteerCardCode(`${printed}/volunteer/qr/vol001`),'vol001');
    }
    assert.equal(coderedBadgeNumber('https://codered-portal.vercel.app.evil.example/qr/CR26001'),null);
    assert.equal(coderedBadgeNumber('http://codered-portal.vercel.app/qr/CR26001'),null);
  }
});

test('VentureX cache keeps statistics but removes old profile data',()=>{
  const entries=new Map();
  globalThis.sessionStorage={getItem:key=>entries.get(key)||null,setItem:(key,value)=>entries.set(key,value),removeItem:key=>entries.delete(key)};
  entries.set('codered:venturex-home',JSON.stringify({userId:'u1',profile:{email:'private@example.com'},stats:{connectionsMade:1}}));
  assert.deepEqual(readVenturexCache('u1'),{userId:'u1',stats:{connectionsMade:1}});
  assert.equal(JSON.parse(entries.get('codered:venturex-home')).profile,undefined);
  rememberVenturexHome('u1',{profile:{name:'Private'},stats:{connectionsMade:2}});
  assert.deepEqual(readVenturexCache('u1'),{userId:'u1',stats:{connectionsMade:2}});
});
