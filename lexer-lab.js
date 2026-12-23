(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined') module.exports = api;
  root.LexerLab = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';

  // This is the cleaned copy of fproj.l. The line endings and the removed roll-number line
  // are retained so the line numbers below are the 2014 file's line numbers.
  const SOURCE = "%{\r\n/*\r\nShubhankar\r\n(roll number removed)\nCompilers\r\n*/\r\nint n = 0;\r\n%}\r\n\r\n/*Regular Expression Definition */\r\ndelim\t[ \\t\\n]\r\nws\t{delim}+\r\nchar .\t \t\r\nchar_literal\t\"\\'\"{char}\"\\'\"\r\nstring_literal\t\"\\\"\"{char}*\"\\\"\"\r\nbool_literal\ttrue|false\r\ndigit\t[0-9]\r\nhex_digit\t[0-9]|[a-fA-F]\r\nhex_literal\t0x{hex_digit}({hex_digit})*\r\ndecimal_literal\t{digit}({digit})*\r\nalpha\t[a-zA-Z_]\r\nalpha_num\t{alpha}|{digit}\r\nid\t{alpha}{alpha_num}*\r\ncond_op \"&&\"|\"||\"\r\neq_op\t\"==\"|\"!=\"\r\nrel_op \"<\"|\">\"|\"<=\"|\">=\"\r\narith_op \"+\"|\"-\"|\"*\"|\"/\"|\"%\"\r\nassign_op\t\"=\"|\\+\\=|\"-=\"\r\ntype\tint|boolean\r\nclass class\r\nprogram program|Program\r\n\r\n%%\r\n\r\n{ws}\r\n{class} {n++; printf (\"%d\\tCLASS\\t%s\\n\", n,yytext); }\r\n{program} {n++; printf (\"%d\\tPROGRAM\\t%s\\n\", n,yytext); }\r\n{type}\t{n++;printf(\"%d\\tTYPE\\t%s\\n\",n,yytext);}\r\nvoid\t{n++; printf (\"%d\\tvoid\\n\", n); }\r\nif\t{n++; printf (\"%d\\tif\\n\", n); }\r\nelse\t{n++; printf (\"%d\\telse\\n\", n); }\r\nfor\t{n++; printf (\"%d\\tfor\\n\", n); }\r\nreturn\t{n++; printf (\"%d\\treturn\\n\", n); } \r\nbreak\t{n++; printf (\"%d\\treturn\\n\", n); } \r\ncontinue\t{n++; printf (\"%d\\treturn\\n\", n); } \r\ncallout\t{n++; printf (\"%d\\tcallout\\n\", n); } \r\n\r\n{bool_literal}\t{n++;printf(\"%d\\tBOOL_LITERAL\\t\\n\",n);}\r\n{assign_op}\t{n++; printf (\"%d\\tASSIGN_OP\\t%s\\n\", n,yytext); } \r\n{arith_op}\t{n++;printf(\"%d\\tARITH_OP\\t%s\\n\",n,yytext);}\r\n{rel_op}\t{n++;printf(\"%d\\tREL_OP\\t%s\\n\",n,yytext);}\r\n{eq_op}\t{n++;printf(\"%d\\tEQ_OP\\t%s\\n\",n,yytext);}\r\n{cond_op}\t{n++;printf(\"%d\\tCOND_OP\\t%s\\n\",n,yytext);}\t\r\n\r\n{char_literal}\t{n++;printf(\"%d\\tCHAR_LITERAL\\t%s\\n\",n,yytext);}\r\n{string_literal}\t{n++;printf(\"%d\\tSTRING_LITERAL\\t%s\\n\",n,yytext);}\r\n{id}\t{n++;printf(\"%d\\tID\\t%s\\n\",n,yytext);}\t\r\n\r\n{hex_literal}\t{n++;printf(\"%d\\tHEX_LITERAL\\t%s\\n\",n,yytext);}\r\n{decimal_literal}\t{n++;printf(\"%d\\tDECIMAL_LITERAL\\t%s\\n\",n,yytext);}\r\n\"!\" {n++; printf (\"%d\\tPrefix_symbol\\t!\\n\", n); }\r\n\"{\" {n++; printf (\"%d\\t{\\n\", n); }\r\n\"}\" {n++; printf (\"%d\\t}\\n\", n); }\r\n\"[\" {n++; printf (\"%d\\t[\\n\", n); }\r\n\"]\" {n++; printf (\"%d\\t]\\n\", n); }\r\n\";\"\t{n++; printf (\"%d\\t;\\n\", n); }\t\r\n\",\"\t{n++; printf (\"%d\\t;\\n\", n); }\t\r\n\"(\"\t{n++; printf (\"%d\\t(\\n\", n); }\r\n\")\"\t{n++; printf (\"%d\\t)\\n\", n); }\r\n\r\n\r\n%%\r\n/* \r\nKeywords(if then else etc),Literals,Operators and other syntax can be identified as token\r\nPrecedence issue: bool literal will come before id and keywords will come before id\r\n \r\n*/";
  const TEST = "class Program{\r\n int a; char b; \r\nvoid func (int x) {} \r\n} \r\nif ( 0x1 <5) y=5\r\nif (x ++= 0)&& ! y != 5;\r\n\"dsf\" \r\n'a'\r\n true false";
  const PROBE = "a = \"x\" + \"y\";\nbreak; continue; f(a,b);\nchar c = 0xFF; x<=10; y==z; t!=u; 12ab @ #\n";
  const EXPECTED_TEST = "1\tCLASS\tclass\n2\tPROGRAM\tProgram\n3\t{\n\r4\tTYPE\tint\n5\tID\ta\n6\t;\n7\tID\tchar\n8\tID\tb\n9\t;\n\r10\tvoid\n11\tID\tfunc\n12\t(\n13\tTYPE\tint\n14\tID\tx\n15\t)\n16\t{\n17\t}\n\r18\t}\n\r19\tif\n20\t(\n21\tHEX_LITERAL\t0x1\n22\tREL_OP\t<\n23\tDECIMAL_LITERAL\t5\n24\t)\n25\tID\ty\n26\tASSIGN_OP\t=\n27\tDECIMAL_LITERAL\t5\n\r28\tif\n29\t(\n30\tID\tx\n31\tARITH_OP\t+\n32\tASSIGN_OP\t+=\n33\tDECIMAL_LITERAL\t0\n34\t)\n35\tCOND_OP\t&&\n36\tPrefix_symbol\t!\n37\tID\ty\n38\tEQ_OP\t!=\n39\tDECIMAL_LITERAL\t5\n40\t;\n\r41\tSTRING_LITERAL\t\"dsf\"\n\r42\tCHAR_LITERAL\t'a'\n\r43\tBOOL_LITERAL\t\n44\tBOOL_LITERAL\t\n";
  const EXPECTED_PROBE = "1\tID\ta\n2\tASSIGN_OP\t=\n3\tSTRING_LITERAL\t\"x\" + \"y\"\n4\t;\n5\treturn\n6\t;\n7\treturn\n8\t;\n9\tID\tf\n10\t(\n11\tID\ta\n12\t;\n13\tID\tb\n14\t)\n15\t;\n16\tID\tchar\n17\tID\tc\n18\tASSIGN_OP\t=\n19\tHEX_LITERAL\t0xFF\n20\t;\n21\tID\tx\n22\tREL_OP\t<=\n23\tDECIMAL_LITERAL\t10\n24\t;\n25\tID\ty\n26\tEQ_OP\t==\n27\tID\tz\n28\t;\n29\tID\tt\n30\tEQ_OP\t!=\n31\tID\tu\n32\t;\n33\tDECIMAL_LITERAL\t12\n34\tID\tab\n@#";
  const UNIVERSE = Array.from({length: 128}, (_, i) => String.fromCharCode(i));

  function parseFile(source) {
    const lines = source.split(/\n/);
    const first = lines.findIndex(line => line.replace(/\r$/, '') === '%%');
    const second = lines.findIndex((line, i) => i > first && line.replace(/\r$/, '') === '%%');
    const defs = {};
    for (let i = 0; i < first; i++) {
      const m = lines[i].replace(/\r$/, '').match(/^([A-Za-z_]\w*)[ \t]+(.+)$/);
      if (m) defs[m[1]] = m[2].trimEnd();
    }
    const rules = [];
    for (let i = first + 1; i < second; i++) {
      const text = lines[i].replace(/\r$/, '');
      if (!text.trim()) continue;
      const m = text.match(/^(\S+)(?:\s+(\{.*\}))?\s*$/);
      if (!m) continue;
      const action = m[2] || '';
      const format = (action.match(/printf\s*\(\s*"((?:\\.|[^"])*)"/) || [])[1];
      rules.push({pattern:m[1], line:i + 1, action, format:format && format.replace(/\\t/g, '\t').replace(/\\n/g, '\n')});
    }
    return {lines, defs, rules};
  }
  function expand(text, defs, seen = new Set()) {
    return text.replace(/\{([A-Za-z_]\w*)\}/g, (_, name) => {
      if (!defs[name] || seen.has(name)) throw Error('Unknown or recursive definition: ' + name);
      const next = new Set(seen); next.add(name);
      return '(' + expand(defs[name], defs, next) + ')';
    });
  }
  function regexAst(text) {
    let p = 0;
    const peek = () => text[p];
    const escaped = () => {
      p++;
      const c = text[p++];
      return c === 't' ? '\t' : c === 'n' ? '\n' : c;
    };
    const atom = () => {
      let c = peek();
      if (c === '(') { p++; const x = alt(); if (peek() !== ')') throw Error('Unclosed group: ' + text); p++; return x; }
      if (c === '[') {
        p++; const chars = new Set();
        while (peek() && peek() !== ']') {
          let a = peek() === '\\' ? escaped() : text[p++];
          if (peek() === '-' && text[p + 1] !== ']') {
            p++; const b = peek() === '\\' ? escaped() : text[p++];
            for (let n = a.charCodeAt(0); n <= b.charCodeAt(0); n++) chars.add(String.fromCharCode(n));
          } else chars.add(a);
        }
        if (peek() !== ']') throw Error('Unclosed class: ' + text); p++; return {kind:'set', chars};
      }
      if (c === '"') {
        p++; const chars = [];
        while (peek() && peek() !== '"') chars.push(peek() === '\\' ? escaped() : text[p++]);
        if (peek() !== '"') throw Error('Unclosed string: ' + text); p++;
        return chars.reduce((a, x) => a ? {kind:'cat', left:a, right:{kind:'set', chars:new Set([x])}} : {kind:'set', chars:new Set([x])}, null) || {kind:'eps'};
      }
      if (c === '.') { p++; return {kind:'set', chars:new Set(UNIVERSE.filter(x => x !== '\n'))}; }
      if (!c || '|)*+'.includes(c)) return null;
      const x = c === '\\' ? escaped() : text[p++];
      return {kind:'set', chars:new Set([x])};
    };
    const repeat = () => {
      let x = atom();
      while (x && (peek() === '*' || peek() === '+')) { const op = text[p++]; x = {kind:op === '*' ? 'star' : 'plus', child:x}; }
      return x;
    };
    const cat = () => {
      let x = repeat(), y;
      while ((y = repeat())) x = x ? {kind:'cat', left:x, right:y} : y;
      return x || {kind:'eps'};
    };
    const alt = () => {
      let x = cat();
      while (peek() === '|') { p++; x = {kind:'alt', left:x, right:cat()}; }
      return x;
    };
    const result = alt();
    if (p !== text.length) throw Error('Could not parse: ' + text.slice(p));
    return result;
  }
  function build(source = SOURCE) {
    const file = parseFile(source), nodes = [];
    const node = () => (nodes.push({eps:[], edges:[], accept:[]}), nodes.length - 1);
    function thompson(ast) {
      const a = node(), b = node();
      if (ast.kind === 'eps') nodes[a].eps.push(b);
      else if (ast.kind === 'set') nodes[a].edges.push({chars:ast.chars, to:b});
      else if (ast.kind === 'cat') {
        const x = thompson(ast.left), y = thompson(ast.right);
        nodes[a].eps.push(x.start);
        nodes[x.end].eps.push(y.start);
        nodes[y.end].eps.push(b);
      } else if (ast.kind === 'alt') {
        const x = thompson(ast.left), y = thompson(ast.right);
        nodes[a].eps.push(x.start, y.start);
        nodes[x.end].eps.push(b);
        nodes[y.end].eps.push(b);
      } else if (ast.kind === 'star' || ast.kind === 'plus') {
        const x = thompson(ast.child);
        nodes[a].eps.push(x.start);
        if (ast.kind === 'star') nodes[a].eps.push(b);
        nodes[x.end].eps.push(x.start, b);
      }
      return {start:a, end:b};
    }
    const start = node();
    file.rules.forEach((rule, index) => {
      const part = thompson(regexAst(expand(rule.pattern, file.defs)));
      nodes[start].eps.push(part.start); nodes[part.end].accept.push(index);
    });
    const closure = input => {
      const out = new Set(input), stack = [...out];
      while (stack.length) for (const to of nodes[stack.pop()].eps) if (!out.has(to)) out.add(to), stack.push(to);
      return out;
    };
    const move = (set, char) => closure([...set].flatMap(id => nodes[id].edges.filter(e => e.chars.has(char)).map(e => e.to)));
    const states = [], keys = new Map(), queue = [];
    const add = set => {
      const key = [...set].sort((a,b) => a-b).join(',');
      if (keys.has(key)) return keys.get(key);
      const id = states.length, accepts = [...set].flatMap(n => nodes[n].accept).sort((a,b) => a-b);
      states.push({id, set, accepts, edges:{}}); keys.set(key,id); queue.push(id); return id;
    };
    const dfaStart = add(closure([start]));
    while (queue.length) {
      const state = states[queue.shift()];
      for (const char of UNIVERSE) {
        const to = move(state.set, char);
        if (to.size) state.edges[char] = add(to);
      }
    }
    return {source, file, nodes, states, start:dfaStart};
  }
  function scan(machine, input) {
    let at = 0, number = 0, output = '', events = [];
    while (at < input.length) {
      let state = machine.start, cursor = at, last = null, path = [state];
      while (cursor < input.length && machine.states[state].edges[input[cursor]] !== undefined) {
        state = machine.states[state].edges[input[cursor++]]; path.push(state);
        if (machine.states[state].accepts.length) last = {end:cursor, state, rule:machine.states[state].accepts[0]};
      }
      if (!last) { output += input[at]; events.push({start:at, end:at + 1, echo:true, path}); at++; continue; }
      const rule = machine.file.rules[last.rule], lexeme = input.slice(at, last.end);
      let line = '';
      if (rule.format) { number++; line = rule.format.replace('%d', number).replace('%s', lexeme); output += line; }
      events.push({start:at, end:last.end, tried:cursor, state:last.state, rule:last.rule, lexeme, line, path, competing:machine.states[last.state].accepts});
      at = last.end;
    }
    return {output, events};
  }
  const machine = build();
  function checks() {
    const a = scan(machine, TEST).output, b = scan(machine, PROBE).output;
    return {test:{expected:EXPECTED_TEST, actual:a, identical:a === EXPECTED_TEST ? 44 : lineCount(a, EXPECTED_TEST), total:44},
      probe:{expected:EXPECTED_PROBE, actual:b, identical:b === EXPECTED_PROBE ? 34 : lineCount(b, EXPECTED_PROBE), total:34}};
  }
  function lineCount(actual, expected) {
    const a = actual.split('\n'), b = expected.split('\n'); let n = 0;
    for (let i=0; i<Math.max(a.length,b.length); i++) if (a[i] === b[i] && a[i] !== '') n++;
    return n;
  }

  function show(c) { return c === '\n' ? '↵' : c === '\r' ? '␍' : c === ' ' ? '·' : c; }
  function charClass(chars) {
    const values = [...new Set(chars)].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
    const parts = [];
    for (let i = 0; i < values.length;) {
      let end = i;
      while (end + 1 < values.length &&
        values[end + 1].codePointAt(0) === values[end].codePointAt(0) + 1) end++;
      const run = values.slice(i, end + 1);
      parts.push(run.length >= 3 ? show(run[0]) + '-' + show(run.at(-1)) : run.map(show).join(' '));
      i = end + 1;
    }
    return parts.join(' ');
  }
  function tokenName(machine, ruleId) {
    const rule = machine.file.rules[ruleId];
    if (!rule.format) return 'ws';
    const fields = rule.format.split('\t');
    return fields[1] || 'ws';
  }
  function stateLabel(machine, id) {
    const state = machine.states[id];
    if (!state.accepts.length) return String(id);
    const winner = state.accepts[0];
    const label = `${id} ${tokenName(machine, winner)} L${machine.file.rules[winner].line}`;
    if (state.accepts.length < 2) return label;
    return `${label} (also ${state.accepts.slice(1).map(rule =>
      `L${machine.file.rules[rule].line}`).join(', ')})`;
  }
  function escapeSvg(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function trace(machine, input) {
    const steps = [];
    let start = 0;
    let number = 0;
    while (start < input.length) {
      let state = machine.start;
      let cursor = start;
      let last = null;
      while (cursor < input.length && machine.states[state].edges[input[cursor]] !== undefined) {
        const from = state;
        const char = input[cursor++];
        state = machine.states[state].edges[char];
        const accepts = machine.states[state].accepts;
        steps.push({kind:'read', pos:cursor - 1, char, from, to:state, accepts});
        if (accepts.length) last = {end:cursor, state, rule:accepts[0]};
      }
      steps.push({kind:'dead', pos:cursor, char:input[cursor] ?? null, state});
      if (!last) {
        steps.push({kind:'echo', pos:start, char:input[start]});
        start++;
        continue;
      }
      const rule = machine.file.rules[last.rule];
      const lexeme = input.slice(start, last.end);
      let output = '';
      if (rule.format) {
        number++;
        output = rule.format.replace('%d', number).replace('%s', lexeme);
      }
      steps.push({kind:'emit', start, end:last.end, rule:last.rule, line:rule.line, lexeme,
        fellBack:cursor - last.end, output, state:last.state});
      start = last.end;
    }
    return steps;
  }

  function edgeList(machine) {
    const pairs = new Map();
    machine.states.forEach(state => Object.entries(state.edges).forEach(([char, to]) => {
      const key = state.id + ':' + to;
      if (!pairs.has(key)) pairs.set(key, {from:state.id, to, chars:[]});
      pairs.get(key).chars.push(char);
    }));
    return [...pairs.values()];
  }

  function layout(machine) {
    const distance = new Map([[machine.start, 0]]);
    const parent = new Map();
    const queue = [machine.start];
    while (queue.length) {
      const from = queue.shift();
      Object.keys(machine.states[from].edges).sort().forEach(char => {
        const to = machine.states[from].edges[char];
        if (!distance.has(to)) {
          distance.set(to, distance.get(from) + 1);
          parent.set(to, {id:from, char});
          queue.push(to);
        }
      });
    }
    const columns = [];
    machine.states.forEach(state => (columns[distance.get(state.id)] ||= []).push(state.id));
    const radius = 12;
    const rowPitch = radius * 2.6;
    const height = Math.max(140, (Math.max(...columns.map(column => column.length)) - 1) * rowPitch + radius * 6);
    const pitch = Math.max(radius * 6, height * 1.6 / Math.max(1, columns.length - 1));
    const width = pitch * Math.max(1, columns.length - 1) + radius * 6;
    const pos = {};
    columns.forEach((column, x) => {
      column.sort((a, b) => {
        const pa = parent.get(a);
        const pb = parent.get(b);
        return (pa ? pos[pa.id].y : height / 2) - (pb ? pos[pb.id].y : height / 2) ||
          (pa?.char || '').localeCompare(pb?.char || '') || a - b;
      });
      const top = (height - (column.length - 1) * rowPitch) / 2;
      column.forEach((id, y) => { pos[id] = {x:radius * 3 + x * pitch, y:top + y * rowPitch}; });
    });
    return {width, height, pos, radius};
  }

  function fitView(drawing, hostWidth, hostHeight) {
    const margin = 1.06;
    const scale = Math.min(hostWidth / (drawing.width * margin), hostHeight / (drawing.height * margin));
    const whole = 2 * drawing.radius * scale >= 5;
    const chosenScale = whole ? scale : hostHeight / (drawing.height * margin);
    const width = hostWidth / chosenScale;
    const height = hostHeight / chosenScale;
    return {
      x: whole ? (drawing.width - width) / 2 : 0,
      y: (drawing.height - height) / 2,
      width,
      height,
      scale: chosenScale,
      whole
    };
  }

  function placeLabel(candidates, occupied) {
    return candidates.find(candidate => !occupied.some(box =>
      candidate.left < box.right && candidate.right > box.left &&
      candidate.top < box.bottom && candidate.bottom > box.top)) || null;
  }

  // Where the read head stands after a step: an emitted or echoed lexeme is behind it.
  function headAfter(step) {
    if (!step) return 0;
    if (step.kind === 'emit') return step.end;
    if (step.kind === 'dead') return step.pos;
    return step.pos + 1;
  }

  // A lexeme of only spaces and line breaks would leave a gap in a sentence, so it is named.
  function lexemeName(lexeme) {
    return /^\s*$/.test(lexeme) ? 'whitespace' : lexeme;
  }

  function quoted(char) {
    return char === '"' ? `'"'` : `"${show(char)}"`;
  }

  // The status line for a step with no transition; `next` is the step that follows it.
  function deadStatus(step, next) {
    if (next?.kind !== 'emit') return 'No rule matched from here, so the character is echoed.';
    const stop = step.char === null ? `The input ends in state ${step.state}` :
      `No transition on ${quoted(step.char)} from state ${step.state}`;
    if (!next.fellBack) return `${stop}, so the token ends here: line ${next.line}.`;
    return `${stop}. Falls back ${next.fellBack} character${next.fellBack === 1 ? '' : 's'} ` +
      `to the last accepting state: line ${next.line}.`;
  }

  // A state label too long for one line puts its rule on a second one.
  function splitLabel(text) {
    return text.replace(/ (?=L\d)/, '\n');
  }

  const PRESETS = [
    {key:'test', label:'My 2014 test file', input:TEST, note:'My own test input from 2014.'},
    {key:'task', label:'Task-sheet example', input:'if (x == 0) y = 5;', note:'The example printed on the task sheet.'},
    {key:'break', label:'break / continue', input:'break; continue;', note:'Lines 44 and 45 print return.'},
    {key:'comma', label:'comma', input:'a,b', note:'Line 67 prints ; for a comma.'},
    {key:'bool', label:'boolean lexeme', input:'true false', note:'Line 48 omits the boolean lexeme.'},
    {key:'char', label:'char type', input:'char b', note:'Line 29 omits char from type, so char is an identifier.'},
    {key:'string', label:'greedy string', input:'"x" + "y"', note:'Line 15 lets a string\'s characters include a quote, so this is one string.'},
    {key:'echo', label:'echoed characters', input:'// . @ #\r',
      note:'No rule matches ., @ or #, so flex echoes them. No rule skips comments either, so // comes out as two ARITH_OP tokens.'},
    {key:'plus', label:'++=', input:'x ++= 0', note:'Longest match gives + then +=; no grammar rule accepts that, and a lexer cannot know.'}
  ];

  function installStyle() {
    if (typeof document === 'undefined' || document.getElementById('lexer-lab-style-2')) return;
    const style = document.createElement('style');
    style.id = 'lexer-lab-style-2';
    style.textContent = `
.lexer-lab { display:grid; gap:12px; min-width:0; font:13px/1.35 ui-monospace,monospace; }
.lexer-controls,.lexer-faults { display:flex; flex-wrap:wrap; gap:7px; }
.lexer-lab button { font:inherit; border:1px solid currentColor; background:transparent; color:inherit; padding:6px; min-height:32px; }
.lexer-input { box-sizing:border-box; width:100%; min-height:72px; white-space:pre; }
.lexer-cells,.lexer-machine,.lexer-rules,.lexer-output { border:1px solid currentColor; box-sizing:border-box; min-width:0; }
.lexer-cells { display:flex; position:relative; overflow:auto; padding:5px; }
.lexer-cells i { font-style:normal; flex:none; min-width:1.15em; text-align:center; border-right:1px dotted currentColor; padding:3px 3px 6px; }
.lexer-cells .try { background:repeating-linear-gradient(135deg,currentColor 0 1.5px,transparent 1.5px 4px) bottom / 100% 5px no-repeat; }
.lexer-cells .accept { outline:2px solid currentColor; }
.lexer-cells .head { border-bottom:3px solid currentColor; }
.lexer-columns { display:grid; grid-template-columns:minmax(0,8fr) minmax(380px,5fr); gap:10px; }
.lexer-machine { height:560px; overflow:hidden; touch-action:none; color:inherit; }
.lexer-machine:focus-visible { outline:3px solid currentColor; outline-offset:2px; }
.lexer-machine svg { display:block; width:100%; height:100%; max-height:none; }
.lx-edge { stroke:currentColor; stroke-opacity:.5; stroke-width:1; fill:none; vector-effect:non-scaling-stroke; }
.lx-edge.walked { stroke-opacity:1; stroke-width:3; }
.lx-edge.labelled { stroke-opacity:1; stroke-width:2.5; stroke-dasharray:8 3; }
.lx-leader { fill:none; stroke:currentColor; stroke-width:1; stroke-dasharray:2 3; vector-effect:non-scaling-stroke; }
.lx-state circle { fill:var(--screen,#101723); stroke:currentColor; vector-effect:non-scaling-stroke; }
.accept-ring,.marker,.last-marker,.dead-marker { fill:none; stroke:currentColor; vector-effect:non-scaling-stroke; }
.marker,.last-marker,.dead-marker { stroke-width:3; }
.marker { stroke-dasharray:5 3; }
.lexer-machine text { fill:currentColor; paint-order:stroke; stroke:var(--screen,#101723); stroke-width:3px; }
.lx-plate { fill:var(--screen,#101723); }
.lexer-rules { position:relative; height:560px; overflow:auto; white-space:pre; tab-size:4; line-height:1.5; }
.lexer-rules .rule-number { position:sticky; left:0; display:inline-block; min-width:3em; background:var(--screen,#101723); }
.lexer-rules .active { font-weight:bold; text-decoration:underline; }
.lexer-output { max-height:210px; overflow:auto; white-space:pre-wrap; padding:8px; }
.lexer-facts { display:grid; gap:8px; }
.lexer-meta { display:flex; flex-wrap:wrap; gap:5px 12px; }
.lexer-note,.lexer-pan-hint,.lexer-preset-note { margin:0; }
.lexer-pan-hint[hidden] { display:none; }
.lexer-lab { grid-template-areas:"note note" "controls input" "cells cells" "columns columns" "output facts" "faults preset"; grid-template-columns:minmax(0,1fr) minmax(0,1fr); }
.lexer-lab > .lexer-note:first-child { grid-area:note; }
.lexer-controls { grid-area:controls; }
.lexer-input-label { grid-area:input; }
.lexer-cells { grid-area:cells; }
.lexer-columns { grid-area:columns; }
.lexer-output-section { grid-area:output; }
.lexer-facts { grid-area:facts; }
.lexer-faults { grid-area:faults; }
.lexer-preset-note { grid-area:preset; }
@media (max-width:899px) {
  .lexer-lab { grid-template-areas:"note" "controls" "input" "cells" "columns" "output" "facts" "faults" "preset"; grid-template-columns:minmax(0,1fr); }
  .lexer-columns { grid-template-columns:minmax(0,1fr); }
  .lexer-machine,.lexer-rules { height:420px; }
}
`;
    document.head.append(style);
  }

  function visual(chart) {
    installStyle();
    chart.replaceChildren();
    const root = document.createElement('div');
    root.className = 'lexer-lab';
    root.innerHTML = `
<p class="lexer-note">32 rules become one machine. Read one character at a time; it keeps the longest accepted prefix, then uses the earliest rule.</p>
<div class="lexer-controls">
  <button type="button" data-action="step">Step character</button>
  <button type="button" data-action="run">Run</button>
  <button type="button" data-action="reset">Reset</button>
  <button type="button" data-action="whole">Whole machine</button>
  <button type="button" data-action="plus">+</button>
  <button type="button" data-action="minus">−</button>
  <label><input data-action="follow" type="checkbox"> Follow the read head</label>
  <label>Speed <input data-action="speed" type="range" min="40" max="900" value="900"></label>
</div>
<label class="lexer-input-label">Input (↵ is a line break)<textarea class="lexer-input"></textarea></label>
<div class="lexer-cells"></div>
<div class="lexer-columns">
  <div><section class="lexer-machine" data-pan="first" tabindex="0"></section><p class="lexer-pan-hint" hidden>Drag sideways for the rest, or press Whole machine.</p></div>
  <section class="lexer-rules"></section>
</div>
<section class="lexer-output-section"><strong>Output in the 2014 print format</strong><pre class="lexer-output"></pre></section>
<div class="lexer-facts"><div class="lexer-meta"></div><p class="lexer-check"></p></div>
<div class="lexer-faults"></div>
<p class="lexer-preset-note" aria-live="polite"></p>
<p class="lexer-note" aria-live="polite"></p>
`;
    chart.append(root);
    const input = root.querySelector('.lexer-input');
    const cells = root.querySelector('.lexer-cells');
    const host = root.querySelector('.lexer-machine');
    const rules = root.querySelector('.lexer-rules');
    const output = root.querySelector('.lexer-output');
    const note = root.querySelector('.lexer-note:last-child');
    const presetNote = root.querySelector('.lexer-preset-note');
    const panHint = root.querySelector('.lexer-pan-hint');
    const follow = root.querySelector('[data-action="follow"]');
    const drawing = layout(machine);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('role', 'img');
    const stateNodes = new Map();
    const edgeNodes = new Map();
    const stateLabels = new Map();
    const statePlates = new Map();
    const startLabels = [];
    const startArrows = [];
    const edgeLabels = new Map();
    const columnXs = [...new Set(Object.values(drawing.pos).map(point => point.x))].sort((a, b) => a - b);
    // Half the space between two columns: a line there crosses no state.
    const channel = (columnXs[1] - columnXs[0]) / 2;
    const s = (name, attrs) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', name);
      Object.entries(attrs || {}).forEach(([key, value]) => el.setAttribute(key, value));
      return el;
    };
    const display = show;
    const edgeLines = s('g');
    svg.append(edgeLines);
    edgeList(machine).forEach(edge => {
      const a = drawing.pos[edge.from];
      const b = drawing.pos[edge.to];
      const backward = b.x <= a.x || b.x - a.x > drawing.width / 4;
      let path = `M${a.x + 12} ${a.y}L${b.x - 12} ${b.y}`;
      if (edge.from === edge.to) {
        path = `M${a.x} ${a.y - 12}C${a.x - 24} ${a.y - 36},${a.x + 24} ${a.y - 36},${a.x + 12} ${a.y - 12}`;
      } else if (backward) {
        path = `M${a.x} ${a.y}C${a.x + 36} ${a.y - 36},${b.x - 36} ${b.y - 36},${b.x} ${b.y}`;
      }
      const line = s('path', {class:'lx-edge', d:path, 'data-from':edge.from, 'data-to':edge.to});
      edgeLines.append(line);
      edgeNodes.set(edge.from + ':' + edge.to, line);
      const label = s('text', {class:'edge-label', 'text-anchor':'middle'});
      label.textContent = charClass(edge.chars);
      edgeLabels.set(edge.from + ':' + edge.to, label);
    });
    const stateLabelLayer = s('g');
    machine.states.forEach(state => {
      const point = drawing.pos[state.id];
      const group = s('g', {class:'lx-state' + (state.id === machine.start ? ' start' : '') + (state.accepts.length ? ' accept' : ''), 'data-id':state.id});
      group.append(s('circle', {cx:point.x, cy:point.y, r:drawing.radius}));
      if (state.accepts.length) group.append(s('circle', {class:'accept-ring', cx:point.x, cy:point.y, r:drawing.radius - 3}));
      const plate = s('rect', {class:'lx-plate'});
      const label = s('text');
      label.textContent = stateLabel(machine, state.id);
      stateLabelLayer.append(plate, label);
      statePlates.set(state.id, plate);
      stateLabels.set(state.id, label);
      if (state.id === machine.start) {
        const arrow = s('path');
        group.append(arrow);
        startArrows.push(arrow);
        const start = s('text');
        start.textContent = 'start';
        group.append(start);
        startLabels.push(start);
      }
      svg.append(group);
      stateNodes.set(state.id, group);
    });
    const leader = s('path', {class:'lx-leader', visibility:'hidden'});
    const edgeLayer = s('g');
    edgeLabels.forEach(label => edgeLayer.append(label));
    svg.append(stateLabelLayer, leader, edgeLayer);
    const marker = s('circle', {class:'marker', r:11, visibility:'hidden'});
    const last = s('rect', {class:'last-marker', width:20, height:20, visibility:'hidden'});
    const dead = s('path', {class:'dead-marker', visibility:'hidden'});
    svg.append(marker, last, dead);
    host.append(svg);
    input.value = TEST;
    rules.replaceChildren(...machine.source.split('\n').map((line, index) => {
      const row = document.createElement('div');
      row.dataset.line = index + 1;
      const number = document.createElement('span');
      number.className = 'rule-number';
      number.textContent = String(index + 1).padStart(2) + '  ';
      row.append(number, document.createTextNode(line.replace(/\r$/, '')));
      return row;
    }));
    root.querySelector('.lexer-meta').textContent =
      `rules: ${machine.file.rules.length} · NFA states: ${machine.nodes.length} · ` +
      `DFA states: ${machine.states.length} · flex: 32 rules, 253 NFA, 110 DFA`;
    const checked = checks();
    root.querySelector('.lexer-check').textContent =
      `${checked.test.identical} of ${checked.test.total} lines identical to flex 2.6.4 on my 2014 test file; ` +
      `${checked.probe.identical} of ${checked.probe.total} on a second input. ` +
      'The check reads my saved bytes with their CR LF line endings; the box above turns them into plain line breaks. ' +
      'Counts can differ because flex builds its NFA differently.';
    let steps = [];
    let index = 0;
    let box;
    let timer;
    let drag;
    let hiddenTransitions = 0;
    let message = '';
    let markedLine;
    const showNote = () => {
      let hidden = '';
      if (hiddenTransitions === 1) hidden = ' 1 more transition leaves this state; zoom in to see it.';
      if (hiddenTransitions > 1) hidden = ` ${hiddenTransitions} more transitions leave this state; zoom in to see them.`;
      if (note.textContent !== message + hidden) note.textContent = message + hidden;
    };
    const say = text => {
      message = text;
      showNote();
    };
    // Label boxes are in screen pixels; x, y and anchor say where the text itself goes.
    const textBox = (x, y, text, anchor = 'start') => {
      const lines = text.split('\n');
      const width = Math.max(...lines.map(line => line.length)) * 7;
      const left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
      const bottom = y + 4 + (lines.length - 1) * 13;
      return {left:left - 2, right:left + width + 2, top:y - 12, bottom, x, y, anchor, lines};
    };
    const stateBox = point => {
      const x = point.x * box.scale;
      const y = point.y * box.scale;
      const radius = drawing.radius * box.scale + 2;
      return {left:x - radius, right:x + radius, top:y - radius, bottom:y + radius};
    };
    // The room a self-loop takes above its state; state labels stay out of it.
    const loopStates = edgeList(machine).filter(edge => edge.from === edge.to).map(edge => drawing.pos[edge.from]);
    const loopBox = point => ({left:(point.x - 7) * box.scale, right:(point.x + 14) * box.scale,
      top:(point.y - 30) * box.scale, bottom:(point.y - 12) * box.scale});
    const insidePanel = area => {
      const left = box.x * box.scale;
      const top = box.y * box.scale;
      return area.left >= left && area.right <= left + host.clientWidth &&
        area.top >= top && area.bottom <= top + host.clientHeight;
    };
    const placeInPanel = (candidates, occupied) => placeLabel(candidates.filter(insidePanel), occupied);
    const drawText = (label, place) => {
      label.style.display = '';
      label.setAttribute('font-size', 11 / box.scale);
      label.setAttribute('x', place.x / box.scale);
      label.setAttribute('y', place.y / box.scale);
      label.setAttribute('text-anchor', place.anchor);
    };
    // Some token names end in the line break of their print format; a label breaks only where asked to.
    const labelText = id => stateLabel(machine, id).replace(/\s+/g, ' ');
    const drawStateLabel = (id, place) => {
      const label = stateLabels.get(id);
      const plate = statePlates.get(id);
      drawText(label, place);
      label.replaceChildren(...place.lines.map((line, row) => {
        const part = s('tspan', {x:place.x / box.scale, dy:row ? 13 / box.scale : 0});
        part.textContent = row < place.lines.length - 1 ? line + ' ' : line;
        return part;
      }));
      plate.style.display = '';
      plate.setAttribute('x', place.left / box.scale);
      plate.setAttribute('y', place.top / box.scale);
      plate.setAttribute('width', (place.right - place.left) / box.scale);
      plate.setAttribute('height', (place.bottom - place.top) / box.scale);
    };
    const hideStateLabel = id => {
      stateLabels.get(id).style.display = 'none';
      statePlates.get(id).style.display = 'none';
    };
    const pushedIntoPanel = area => {
      const first = box.x * box.scale + 4;
      const final = box.x * box.scale + host.clientWidth - 4;
      const shift = Math.max(first - area.left, 0) + Math.min(final - area.right, 0);
      return {...area, x:area.x + shift, left:area.left + shift, right:area.right + shift};
    };
    const besideState = (point, text) => {
      const x = point.x * box.scale;
      const y = point.y * box.scale;
      // Outside the state's own box, and at least 15 screen px out so a small drawing clears the marker ring.
      const gap = Math.max(15, drawing.radius * box.scale + 5);
      const extra = (text.split('\n').length - 1) * 13;
      return [
        textBox(x + gap, y + 4 - extra / 2, text),
        textBox(x - gap, y + 4 - extra / 2, text, 'end'),
        textBox(x, y - gap - 2 - extra, text, 'middle'),
        textBox(x, y + gap + 10, text, 'middle')
      ];
    };
    const awayFromState = (point, text) => {
      const x = point.x * box.scale;
      const y = point.y * box.scale;
      const side = channel * box.scale;
      const candidates = [];
      for (let distance = 20; distance < host.clientHeight; distance += 8) {
        [y - distance, y + distance].forEach(baseline => {
          candidates.push(textBox(x + side, baseline, text, 'middle'), textBox(x - side, baseline, text, 'middle'));
        });
      }
      return candidates;
    };
    const drawLeader = (point, place) => {
      const x = point.x * box.scale;
      const ring = place.x > x ? x + 11 : x - 11;
      const end = place.y < point.y * box.scale ? place.bottom : place.top;
      leader.setAttribute('d', `M${ring / box.scale} ${point.y}H${place.x / box.scale}V${end / box.scale}`);
      leader.setAttribute('visibility', 'visible');
    };
    const placeStartLabels = (shown, occupied) => {
      startLabels.forEach((label, position) => {
        const point = drawing.pos[machine.start];
        const x = point.x * box.scale;
        const y = point.y * box.scale;
        const radius = drawing.radius * box.scale;
        const arrowTail = x - radius - 25;
        const arrowHead = x - radius - 3;
        startArrows[position].setAttribute('d',
          `M${arrowTail / box.scale} ${point.y}L${arrowHead / box.scale} ${point.y}`);
        const width = label.textContent.length * 7;
        let place = textBox(arrowTail - 8, y, label.textContent, 'end');
        if (arrowTail - width - 8 < 4) {
          // Centred over the ring, but never cut by the panel's left edge while the ring is in view.
          const panelLeft = box.x * box.scale;
          const centre = x + radius > panelLeft ? Math.max(x, panelLeft + 4 + width / 2) : x;
          place = textBox(centre, y - radius - 8, label.textContent, 'middle');
        }
        drawText(label, place);
        label.style.display = shown ? '' : 'none';
        if (shown) occupied.push(place);
      });
    };
    const placeActiveLabels = (active, occupied, loops) => {
      leader.setAttribute('visibility', 'hidden');
      active.forEach(id => {
        const point = drawing.pos[id];
        const text = labelText(id);
        const taken = occupied.concat(loops);
        let place = placeInPanel(besideState(point, text), taken) ||
          placeInPanel(besideState(point, splitLabel(text)), taken);
        if (!place && insidePanel(stateBox(point))) {
          place = placeInPanel(awayFromState(point, text), taken);
          if (place) {
            drawLeader(point, place);
          } else {
            // Nothing is free: go above or below the state, pushed inside the panel, over what is there.
            const [, , above, below] = besideState(point, splitLabel(text)).map(pushedIntoPanel);
            place = insidePanel(above) ? above : below;
          }
        }
        if (!place) {
          hideStateLabel(id);
          return;
        }
        occupied.push(place);
        drawStateLabel(id, place);
        stateLabelLayer.append(statePlates.get(id), stateLabels.get(id));
      });
    };
    const alongEdge = (line, text) => {
      const length = line.getTotalLength();
      // Nearest the target first: all the edges of a state run together where they leave it.
      return [.8, .7, .6, .5, .4, .3, .9, .2].map(fraction => {
        const point = line.getPointAtLength(length * fraction);
        return textBox(point.x * box.scale, point.y * box.scale + 4, text, 'middle');
      });
    };
    const placeEdgeLabels = (active, occupied) => {
      hiddenTransitions = 0;
      edgeLabels.forEach((label, key) => {
        const [from] = key.split(':').map(Number);
        const line = edgeNodes.get(key);
        const walked = line.classList.contains('walked');
        const wanted = index > 0 && (active.includes(from) || walked);
        const place = wanted ? placeInPanel(alongEdge(line, label.textContent), occupied) : null;
        line.classList.toggle('labelled', Boolean(place) && !walked);
        if (place || walked) edgeLines.append(line);
        if (place) {
          occupied.push(place);
          drawText(label, place);
        } else {
          label.style.display = 'none';
          // Zooming can only bring back a label of a state that is on screen.
          if (wanted && active.includes(from) && insidePanel(stateBox(drawing.pos[from]))) hiddenTransitions++;
        }
      });
    };
    const placeAcceptLabels = (active, occupied, loops) => {
      machine.states.forEach(state => {
        if (active.includes(state.id)) return;
        const point = drawing.pos[state.id];
        const readable = box.scale >= 1 && state.accepts.length && insidePanel(stateBox(point));
        const text = labelText(state.id);
        const place = readable ? placeInPanel(besideState(point, text), occupied.concat(loops)) : null;
        if (!place) {
          hideStateLabel(state.id);
          return;
        }
        occupied.push(place);
        drawStateLabel(state.id, place);
      });
    };
    const setView = (next, pan) => {
      box = next;
      box.scale = host.clientWidth / box.width;
      svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
      host.dataset.pan = pan;
      const active = [...stateNodes].filter(([, group]) =>
        group.classList.contains('now') || group.classList.contains('dead') ||
        group.classList.contains('last')).map(([id]) => id);
      const occupied = machine.states.map(state => stateBox(drawing.pos[state.id]));
      const loops = loopStates.map(loopBox);
      placeStartLabels(active.includes(machine.start), occupied);
      placeActiveLabels(active, occupied, loops);
      placeEdgeLabels(active, occupied);
      placeAcceptLabels(active, occupied, loops);
      showNote();
      const markerSize = 22 / box.scale;
      marker.setAttribute('r', markerSize / 2);
      last.setAttribute('width', markerSize);
      last.setAttribute('height', markerSize);
      panHint.hidden = pan !== 'first' || box.whole;
    };
    const firstView = () => {
      if (!host.clientWidth || !host.clientHeight) return;
      setView(fitView(drawing, host.clientWidth, host.clientHeight), 'first');
    };
    const whole = () => {
      if (!host.clientWidth || !host.clientHeight) return;
      const scale = Math.min(host.clientWidth / (drawing.width * 1.06), host.clientHeight / (drawing.height * 1.06));
      setView({
        x:(drawing.width - host.clientWidth / scale) / 2,
        y:(drawing.height - host.clientHeight / scale) / 2,
        width:host.clientWidth / scale,
        height:host.clientHeight / scale
      }, 'whole');
      follow.checked = false;
      host.dataset.followChosen = 'yes';
    };
    const zoom = factor => {
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      box.width /= factor;
      box.height /= factor;
      box.x = x - box.width / 2;
      box.y = y - box.height / 2;
      setView(box, 'zoom');
    };
    // The marked rule is that of the last lexeme emitted so far, so a new input starts with none.
    const markRule = () => {
      const line = steps.slice(0, index).findLast(item => item.kind === 'emit')?.line;
      if (line === markedLine && steps[index - 1]?.kind !== 'emit') return;
      markedLine = line;
      rules.querySelectorAll('.active').forEach(item => item.classList.remove('active'));
      const row = rules.querySelector(`[data-line="${line}"]`);
      row?.classList.add('active');
      rules.scrollTop = row ? row.offsetTop - rules.clientHeight / 2 : 0;
    };
    const followState = point => {
      if (!follow.checked) return;
      const scale = Math.max(1, box.scale);
      const width = host.clientWidth / scale;
      const height = host.clientHeight / scale;
      const margin = drawing.radius * 2;
      box = {
        x:Math.max(-margin, Math.min(drawing.width - width + margin, point.x - width / 2)),
        y:Math.max(-margin, Math.min(drawing.height - height + margin, point.y - height / 2)),
        width,
        height
      };
      setView(box, 'follow');
    };
    // Scrolls only the character row, never the page.
    const showHead = head => {
      const cell = cells.children[Math.min(head, cells.children.length - 1)];
      if (cell) cells.scrollLeft = cell.offsetLeft - (cells.clientWidth - cell.offsetWidth) / 2;
    };
    const paint = () => {
      const current = steps[index - 1];
      const previousReads = steps.slice(0, index).filter(item => item.kind === 'read');
      const head = headAfter(current);
      const lexemeStart = headAfter(steps.slice(0, index).findLast(item => item.kind === 'emit' || item.kind === 'echo'));
      const accept = previousReads.at(-1)?.accepts.length ? previousReads.at(-1).pos : -1;
      cells.replaceChildren(...[...input.value].map((char, position) => {
        const cell = document.createElement('i');
        cell.textContent = display(char);
        if (position >= lexemeStart && position < head) cell.classList.add('try');
        if (position === accept) cell.classList.add('accept');
        if (position === head) cell.classList.add('head');
        return cell;
      }));
      showHead(head);
      const outputSoFar = steps.slice(0, index).map(item =>
        item.kind === 'emit' ? item.output : item.kind === 'echo' ? item.char : '').join('');
      output.textContent = outputSoFar || 'No token yet. Press Step character.';
      markRule();
      stateNodes.forEach(group => group.classList.remove('now', 'last', 'dead'));
      edgeNodes.forEach(path => path.classList.remove('walked'));
      marker.setAttribute('visibility', 'hidden');
      last.setAttribute('visibility', 'hidden');
      dead.setAttribute('visibility', 'hidden');
      const tokenStart = steps.slice(0, index).reduce((start, item, position) =>
        item.kind === 'emit' || item.kind === 'echo' ? position + 1 : start, 0);
      steps.slice(tokenStart, index).filter(item => item.kind === 'read').forEach(item => {
        edgeNodes.get(item.from + ':' + item.to)?.classList.add('walked');
      });
      if (!current) {
        stateNodes.get(machine.start).classList.add('now');
        const point = drawing.pos[machine.start];
        marker.setAttribute('cx', point.x);
        marker.setAttribute('cy', point.y);
        marker.setAttribute('visibility', 'visible');
        setView(box, host.dataset.pan);
        say('Start state. Nothing has been read yet.');
        return;
      }
      if (current.kind === 'read') {
        const point = drawing.pos[current.to];
        edgeNodes.get(current.from + ':' + current.to)?.classList.add('walked');
        stateNodes.get(current.to).classList.add('now');
        marker.setAttribute('cx', point.x);
        marker.setAttribute('cy', point.y);
        marker.setAttribute('visibility', 'visible');
        followState(point);
        say(current.accepts.length ?
          `State ${current.to} accepts line ${machine.file.rules[current.accepts[0]].line}.` :
          `Read ${display(current.char)} into state ${current.to}.`);
      } else if (current.kind === 'dead') {
        const point = drawing.pos[current.state];
        stateNodes.get(current.state).classList.add('dead');
        const cross = 11 / box.scale;
        dead.setAttribute('d', `M${point.x-cross} ${point.y-cross}L${point.x+cross} ${point.y+cross}M${point.x+cross} ${point.y-cross}L${point.x-cross} ${point.y+cross}`);
        dead.setAttribute('visibility', 'visible');
        followState(point);
        say(deadStatus(current, steps[index]));
      } else if (current.kind === 'emit') {
        const point = drawing.pos[current.state];
        stateNodes.get(current.state).classList.add('last');
        last.setAttribute('x', point.x - 10);
        last.setAttribute('y', point.y - 10);
        last.setAttribute('visibility', 'visible');
        followState(point);
        const accepts = machine.states[current.state].accepts;
        say(accepts.length > 1 ?
          `This accepting state has rules ${accepts.map(rule => machine.file.rules[rule].line).join(' and ')}; ` +
          'the earlier line wins.' :
          `Emitted ${lexemeName(current.lexeme)} from line ${current.line}.`);
      } else {
        const point = drawing.pos[machine.start];
        stateNodes.get(machine.start).classList.add('now');
        marker.setAttribute('cx', point.x);
        marker.setAttribute('cy', point.y);
        marker.setAttribute('visibility', 'visible');
        followState(point);
        say(`No rule matches ${quoted(current.char)}. Flex echoes it.`);
      }
      setView(box, host.dataset.pan);
    };
    const reset = () => {
      if (!host.clientWidth || !host.clientHeight) {
        requestAnimationFrame(reset);
        return;
      }
      clearInterval(timer);
      timer = null;
      root.querySelector('[data-action="run"]').textContent = 'Run';
      index = 0;
      steps = trace(machine, input.value);
      follow.checked = false;
      delete host.dataset.followChosen;
      firstView();
      paint();
    };
    const advance = () => {
      if (index >= steps.length) return;
      if (!host.dataset.followChosen) follow.checked = true;
      index++;
      paint();
    };
    root.querySelector('[data-action="step"]').onclick = advance;
    root.querySelector('[data-action="reset"]').onclick = reset;
    root.querySelector('[data-action="whole"]').onclick = whole;
    root.querySelector('[data-action="plus"]').onclick = () => zoom(1.3);
    root.querySelector('[data-action="minus"]').onclick = () => zoom(1 / 1.3);
    root.querySelector('[data-action="run"]').onclick = event => {
      const runButton = event.currentTarget;
      if (timer) { clearInterval(timer); timer = null; runButton.textContent = 'Run'; return; }
      if (!host.dataset.followChosen) follow.checked = true;
      runButton.textContent = 'Pause';
      timer = setInterval(() => {
        if (index >= steps.length) {
          clearInterval(timer);
          timer = null;
          runButton.textContent = 'Run';
        } else advance();
      }, 940 - +root.querySelector('[data-action="speed"]').value);
    };
    follow.addEventListener('change', () => { host.dataset.followChosen = 'yes'; });
    host.addEventListener('pointerdown', event => {
      drag = {x:event.clientX, y:event.clientY};
      host.setPointerCapture(event.pointerId);
    });
    host.addEventListener('pointermove', event => {
      if (!drag) return;
      box.x -= (event.clientX - drag.x) * box.width / host.clientWidth;
      box.y -= (event.clientY - drag.y) * box.height / host.clientHeight;
      drag = {x:event.clientX, y:event.clientY};
      follow.checked = false;
      host.dataset.followChosen = 'yes';
      setView(box, 'manual');
    });
    host.addEventListener('pointerup', () => { drag = null; });
    host.addEventListener('wheel', event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2);
    }, {passive:false});
    host.addEventListener('keydown', event => {
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoom(1.2);
      } else if (event.key === '-') {
        event.preventDefault();
        zoom(1 / 1.2);
      } else if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        box.x += event.key === 'ArrowLeft' ? -30 : event.key === 'ArrowRight' ? 30 : 0;
        box.y += event.key === 'ArrowUp' ? -30 : event.key === 'ArrowDown' ? 30 : 0;
        follow.checked = false;
        host.dataset.followChosen = 'yes';
        setView(box, 'manual');
      }
    });
    new ResizeObserver(() => {
      if (host.dataset.pan === 'first') firstView();
      if (host.dataset.pan === 'whole') whole();
    }).observe(host);
    PRESETS.forEach(preset => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.preset = preset.key;
      button.textContent = preset.label;
      button.onclick = () => {
        input.value = preset.input;
        presetNote.textContent = preset.note;
        reset();
      };
      root.querySelector('.lexer-faults').append(button);
    });
    input.addEventListener('input', reset);
    reset();
  }

  const demo = {
    title:'A live finite automaton',
    kind:'Browser reconstruction from fproj.l',
    fields:[],
    hint:'The page builds the NFA and DFA from the embedded 2014 Lex rules. No network request is made.',
    setup:'',
    python:'',
    print:'',
    wide:true,
    mount:visual,
    draw() {
      return ['NFA → DFA · longest match, earliest rule', null,
        'The visual compares its scan with flex 2.6.4 on two saved inputs.'];
    }
  };
  return {
    SOURCE, TEST, PROBE, EXPECTED_TEST, EXPECTED_PROBE, PRESETS, build, scan, trace,
    edgeList, layout, fitView, charClass, stateLabel, placeLabel, headAfter, lexemeName, deadStatus, splitLabel, machine, checks, demo
  };
});
