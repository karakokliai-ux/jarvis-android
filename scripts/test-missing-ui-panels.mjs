import fs from 'node:fs';
import assert from 'node:assert';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const files=['app-shell-ui.js','command-palette-ui.js','notification-center-ui.js','search-history-ui.js','theme-customizer-ui.js','data-export-ui.js','offline-status-ui.js','performance-monitor-ui.js'];
const index=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const f of files){
  assert.ok(fs.existsSync(new URL('../'+f,import.meta.url)),f+' exists');
  assert.ok(index.includes(f),f+' wired in index.html');
}
const shell=require('../app-shell-ui.js');
assert.equal(shell.status({GRAVIS_VERSION:'v1'},{onLine:true,language:'he'}).online,true);
const palette=require('../command-palette-ui.js');
assert.equal(palette.filterCommands([{label:'Chat'},{label:'HUD'}],'hu').length,1);
const notify=require('../notification-center-ui.js');
const list=notify.addItem([],'שלום','2027-01-02T00:00:00Z');
assert.equal(notify.unreadCount(list),1);
const history=require('../search-history-ui.js');
assert.deepEqual(history.addQuery(['a','b'],'b'),['b','a']);
assert.deepEqual(history.addQuery(['a'],'  '),['a']);
const theme=require('../theme-customizer-ui.js');
assert.deepEqual(theme.normalize({accent:'nope',fontScale:9}),{accent:'cyan',fontScale:1.3});
const exp=require('../data-export-ui.js');
assert.deepEqual(exp.summarize([{value:'abc'},{value:'de'}]),{keys:2,totalChars:5});
const offline=require('../offline-status-ui.js');
assert.equal(offline.describe(false,null).online,false);
const perf=require('../performance-monitor-ui.js');
assert.deepEqual(perf.summarize({startTime:100,loadEventEnd:600,domContentLoadedEventEnd:400},7),
  {loadMs:500,domMs:300,resources:7});
console.log('missing UI panels ok: '+files.length+' files');
