#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { annotateImage, THEMES } = require('../annotate.js');

const VERSION = require('../package.json').version;

const HELP = `annotate-shot ${VERSION} - annotated screenshots for docs and bug reports

Usage:
  node bin/annotate-shot.js <input> <output> --spec <spec.json> [options]
  node bin/annotate-shot.js <input> <output> --annotations '<json>' [options]

Options:
  --spec <file>          JSON spec: {"annotations":[...], ...} or a bare array.
                         Use "-" to read the spec from stdin.
  --annotations <json>   Inline annotations JSON array (overrides --spec).
  --theme <name>         documentation | tutorial | bugReport | highlight
  --scale <n>            Override automatic annotation scale (default: auto).
  --margin <px>          Add padding around the screenshot; annotations stay
                         aligned to original-image coordinates.
  --matte <color>        Margin background color (default: #FFFFFF).
  --frame                Wrap the result in a card frame.
  --no-frame             Disable the frame even if the spec enables it.
  --browser-bar          Add a browser bar to the frame (implies --frame).
  --no-browser-bar       Disable the browser bar.
  --frame-padding <px>   Frame padding in pixels.
  --frame-bg <color>     Frame background color.
  --frame-radius <px>    Frame corner radius in pixels.
  --no-frame-shadow      Disable the frame shadow.
  --downscale <n>        Resize width by this factor after annotating.
  --format <fmt>         png | webp | jpeg (default: inferred from output
                         extension, else png).
  --quality <1-100>      Quality for webp/jpeg (default: 90).
  --json                 Print one JSON result line instead of a summary.
  -h, --help             Show this help.
  -V, --version          Show version.

Spec object example:
  {
    "theme": "documentation",
    "margin": 24,
    "frame": { "padding": 40, "browserBar": true },
    "annotations": [
      { "type": "callout", "x": 420, "y": 120, "text": "中文气泡" }
    ]
  }

Annotation types: marker, arrow, curved-arrow, callout, rect, circle, label,
highlight, blur, connector, icon, spotlight. See README.md for fields.
Coordinates are pixels in the original input image.
Note: "blur" is a visual overlay, not guaranteed redaction; cover secrets with
an opaque "rect" (for example fill: "#000000") instead.
`;

function fail(message) {
  throw new Error(message);
}

function parseNumber(raw, name, { integer = false, min = null, max = null, exclusiveMin = false } = {}) {
  if (raw === null || raw === undefined || typeof raw === 'boolean' || typeof raw === 'object') {
    fail(`${name} must be a number`);
  }
  if (String(raw).trim() === '') fail(`${name} must be a number`);
  const value = Number(raw);
  if (!Number.isFinite(value)) fail(`${name} must be a number`);
  if (integer && !Number.isInteger(value)) fail(`${name} must be an integer`);
  if (min !== null) {
    if (exclusiveMin ? !(value > min) : !(value >= min)) {
      fail(`${name} must be ${exclusiveMin ? '>' : '>='} ${min}`);
    }
  }
  if (max !== null && !(value <= max)) fail(`${name} must be <= ${max}`);
  return value;
}

function parseFormat(raw, name = 'format') {
  const value = String(raw).toLowerCase();
  if (value === 'jpg') return 'jpeg';
  if (value === 'png' || value === 'jpeg' || value === 'webp') return value;
  fail(`${name} must be one of: png, webp, jpeg`);
}

function validateTheme(value, name = 'theme') {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(THEMES, value)) {
    fail(`${name} must be one of: ${Object.keys(THEMES).join(', ')}`);
  }
  return value;
}

function parseCli(argv) {
  const cli = {
    positional: [],
    specPath: null,
    annotationsRaw: null,
    theme: undefined,
    scale: undefined,
    margin: undefined,
    matte: undefined,
    downscale: undefined,
    quality: undefined,
    format: undefined,
    frame: undefined,
    frameOverrides: {},
    json: false,
    help: false,
    version: false
  };

  let stopOptions = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (stopOptions) {
      cli.positional.push(arg);
      continue;
    }
    if (arg === '--') {
      stopOptions = true;
      continue;
    }

    let name = arg;
    let inlineValue = null;
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=');
      name = arg.slice(0, eq);
      inlineValue = arg.slice(eq + 1);
    }

    const takeValue = () => {
      if (inlineValue !== null) return inlineValue;
      if (i + 1 >= argv.length) fail(`Missing value for ${name}`);
      return argv[++i];
    };
    const noValue = () => {
      if (inlineValue !== null) fail(`${name} does not take a value`);
    };

    switch (name) {
      case '-h':
      case '--help':
        noValue();
        cli.help = true;
        break;
      case '-V':
      case '--version':
        noValue();
        cli.version = true;
        break;
      case '--json':
        noValue();
        cli.json = true;
        break;
      case '--spec':
        cli.specPath = takeValue();
        break;
      case '--annotations':
        cli.annotationsRaw = takeValue();
        break;
      case '--theme':
        cli.theme = validateTheme(takeValue(), '--theme');
        break;
      case '--scale':
        cli.scale = parseNumber(takeValue(), '--scale', { min: 0, exclusiveMin: true });
        break;
      case '--margin':
        cli.margin = parseNumber(takeValue(), '--margin', { integer: true, min: 0 });
        break;
      case '--matte':
        cli.matte = takeValue();
        break;
      case '--downscale':
        cli.downscale = parseNumber(takeValue(), '--downscale', { min: 0, exclusiveMin: true });
        break;
      case '--quality':
        cli.quality = parseNumber(takeValue(), '--quality', { integer: true, min: 1, max: 100 });
        break;
      case '--format':
        cli.format = parseFormat(takeValue(), '--format');
        break;
      case '--frame':
        noValue();
        cli.frame = true;
        break;
      case '--no-frame':
        noValue();
        cli.frame = false;
        break;
      case '--browser-bar':
        noValue();
        cli.frameOverrides.browserBar = true;
        break;
      case '--no-browser-bar':
        noValue();
        cli.frameOverrides.browserBar = false;
        break;
      case '--frame-padding':
        cli.frameOverrides.padding = parseNumber(takeValue(), '--frame-padding', { integer: true, min: 0 });
        break;
      case '--frame-bg':
        cli.frameOverrides.background = takeValue();
        break;
      case '--frame-radius':
        cli.frameOverrides.radius = parseNumber(takeValue(), '--frame-radius', { integer: true, min: 0 });
        break;
      case '--no-frame-shadow':
        noValue();
        cli.frameOverrides.shadow = false;
        break;
      default:
        if (arg.startsWith('-')) fail(`Unknown option: ${arg}`);
        cli.positional.push(arg);
    }
  }
  return cli;
}

function readSpec(specPath) {
  let text;
  try {
    text = fs.readFileSync(specPath === '-' ? 0 : path.resolve(specPath), 'utf8');
  } catch (err) {
    fail(`Cannot read spec "${specPath}": ${err.message}`);
  }
  try {
    const parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
    if (Array.isArray(parsed)) return { annotations: parsed };
    if (!parsed || typeof parsed !== 'object') {
      fail('Spec JSON must be an annotation array or an object with an "annotations" array');
    }
    return parsed;
  } catch (err) {
    if (err.message.startsWith('Spec JSON must')) throw err;
    fail(`Invalid JSON in spec "${specPath}": ${err.message}`);
  }
}

function buildOptions(cli, spec, inputPath, outputPath) {
  if (spec.theme !== undefined && spec.theme !== null) validateTheme(spec.theme, 'spec.theme');
  if (spec.annotations !== undefined && !Array.isArray(spec.annotations)) {
    fail('spec.annotations must be an array');
  }

  let annotations = spec.annotations;
  if (cli.annotationsRaw !== null) {
    try {
      annotations = JSON.parse(cli.annotationsRaw);
    } catch (err) {
      fail(`Invalid --annotations JSON: ${err.message}`);
    }
  }
  if (!Array.isArray(annotations)) {
    fail('No annotations found. Provide --spec <file> with an "annotations" array or --annotations <json>.');
  }

  const options = {};

  const theme = cli.theme !== undefined ? cli.theme : validateTheme(spec.theme, 'spec.theme');
  if (theme !== null && theme !== undefined) options.theme = theme;

  if (spec.scale !== undefined) options.scale = parseNumber(spec.scale, 'spec.scale', { min: 0, exclusiveMin: true });
  if (cli.scale !== undefined) options.scale = cli.scale;

  if (spec.margin !== undefined) options.margin = parseNumber(spec.margin, 'spec.margin', { integer: true, min: 0 });
  if (cli.margin !== undefined) options.margin = cli.margin;

  if (spec.matte !== undefined) {
    if (typeof spec.matte !== 'string') fail('spec.matte must be a string');
    options.matte = spec.matte;
  }
  if (cli.matte !== undefined) options.matte = cli.matte;

  if (spec.downscale !== undefined) {
    options.downscale = parseNumber(spec.downscale, 'spec.downscale', { min: 0, exclusiveMin: true });
  }
  if (cli.downscale !== undefined) options.downscale = cli.downscale;

  if (spec.quality !== undefined) {
    options.quality = parseNumber(spec.quality, 'spec.quality', { integer: true, min: 1, max: 100 });
  }
  if (cli.quality !== undefined) options.quality = cli.quality;

  let format;
  if (spec.format !== undefined) format = parseFormat(spec.format, 'spec.format');
  if (cli.format !== undefined) format = cli.format;
  if (!format) {
    const ext = path.extname(outputPath).toLowerCase();
    format = ext === '.jpg' || ext === '.jpeg' ? 'jpeg' : ext === '.webp' ? 'webp' : 'png';
  }
  options.format = format;

  let frame = spec.frame;
  if (frame !== undefined && frame !== null && typeof frame !== 'boolean') {
    if (typeof frame !== 'object' || Array.isArray(frame)) {
      fail('spec.frame must be a boolean or an object');
    }
  }
  if (frame === null) frame = undefined;
  if (cli.frame === true && (frame === undefined || frame === false)) frame = true;
  if (cli.frame === false) frame = false;

  const frameOverrideKeys = Object.keys(cli.frameOverrides);
  if (frameOverrideKeys.length > 0) {
    if (frame === false) fail('Frame options cannot be combined with --no-frame');
    const base = frame && typeof frame === 'object' ? frame : {};
    frame = { ...base, ...cli.frameOverrides };
  }
  if (frame !== undefined) options.frame = frame;

  // Fail early with a clearer message if the input is missing (annotateImage would too).
  if (!fs.existsSync(inputPath)) fail(`Input file not found: ${inputPath}`);
  if (path.resolve(inputPath) === path.resolve(outputPath)) {
    fail('Output path must differ from input path (avoid overwriting the only copy of the screenshot).');
  }

  return { annotations, options };
}

async function main() {
  let cli;
  try {
    cli = parseCli(process.argv.slice(2));
  } catch (err) {
    console.error(`annotate-shot: ${err.message}`);
    console.error('Run with --help for usage.');
    process.exitCode = 1;
    return;
  }

  if (cli.help) {
    console.log(HELP);
    return;
  }
  if (cli.version) {
    console.log(VERSION);
    return;
  }

  if (cli.positional.length !== 2) {
    console.error('annotate-shot: expected <input> and <output>');
    console.error('Run with --help for usage.');
    process.exitCode = 1;
    return;
  }

  const [inputPath, outputPath] = cli.positional;

  try {
    const spec = cli.specPath ? readSpec(cli.specPath) : {};
    const { annotations, options } = buildOptions(cli, spec, inputPath, outputPath);

    fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });
    const result = await annotateImage(inputPath, outputPath, annotations, options);

    if (cli.json) {
      console.log(JSON.stringify(result));
    } else {
      console.log(`✓ ${result.outputPath} · ${result.width}x${result.height} · ${result.annotationCount} annotations · scale ${result.scale}`);
    }
  } catch (err) {
    console.error(`annotate-shot: ${err.message}`);
    process.exitCode = 1;
  }
}

main();
