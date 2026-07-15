/******/ (() => { // webpackBootstrap
/******/ 	var __webpack_modules__ = ({

/***/ "./node_modules/.pnpm/dijkstrajs@1.0.3/node_modules/dijkstrajs/dijkstra.js"
/*!*********************************************************************************!*\
  !*** ./node_modules/.pnpm/dijkstrajs@1.0.3/node_modules/dijkstrajs/dijkstra.js ***!
  \*********************************************************************************/
(module) {

"use strict";


/******************************************************************************
 * Created 2008-08-19.
 *
 * Dijkstra path-finding functions. Adapted from the Dijkstar Python project.
 *
 * Copyright (C) 2008
 *   Wyatt Baldwin <self@wyattbaldwin.com>
 *   All rights reserved
 *
 * Licensed under the MIT license.
 *
 *   http://www.opensource.org/licenses/mit-license.php
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 *****************************************************************************/
var dijkstra = {
  single_source_shortest_paths: function (graph, s, d) {
    // Predecessor map for each node that has been encountered.
    // node ID => predecessor node ID
    var predecessors = {};

    // Costs of shortest paths from s to all nodes encountered.
    // node ID => cost
    var costs = {};
    costs[s] = 0;

    // Costs of shortest paths from s to all nodes encountered; differs from
    // `costs` in that it provides easy access to the node that currently has
    // the known shortest path from s.
    // XXX: Do we actually need both `costs` and `open`?
    var open = dijkstra.PriorityQueue.make();
    open.push(s, 0);
    var closest, u, v, cost_of_s_to_u, adjacent_nodes, cost_of_e, cost_of_s_to_u_plus_cost_of_e, cost_of_s_to_v, first_visit;
    while (!open.empty()) {
      // In the nodes remaining in graph that have a known cost from s,
      // find the node, u, that currently has the shortest path from s.
      closest = open.pop();
      u = closest.value;
      cost_of_s_to_u = closest.cost;

      // Get nodes adjacent to u...
      adjacent_nodes = graph[u] || {};

      // ...and explore the edges that connect u to those nodes, updating
      // the cost of the shortest paths to any or all of those nodes as
      // necessary. v is the node across the current edge from u.
      for (v in adjacent_nodes) {
        if (adjacent_nodes.hasOwnProperty(v)) {
          // Get the cost of the edge running from u to v.
          cost_of_e = adjacent_nodes[v];

          // Cost of s to u plus the cost of u to v across e--this is *a*
          // cost from s to v that may or may not be less than the current
          // known cost to v.
          cost_of_s_to_u_plus_cost_of_e = cost_of_s_to_u + cost_of_e;

          // If we haven't visited v yet OR if the current known cost from s to
          // v is greater than the new cost we just found (cost of s to u plus
          // cost of u to v across e), update v's cost in the cost list and
          // update v's predecessor in the predecessor list (it's now u).
          cost_of_s_to_v = costs[v];
          first_visit = typeof costs[v] === 'undefined';
          if (first_visit || cost_of_s_to_v > cost_of_s_to_u_plus_cost_of_e) {
            costs[v] = cost_of_s_to_u_plus_cost_of_e;
            open.push(v, cost_of_s_to_u_plus_cost_of_e);
            predecessors[v] = u;
          }
        }
      }
    }
    if (typeof d !== 'undefined' && typeof costs[d] === 'undefined') {
      var msg = ['Could not find a path from ', s, ' to ', d, '.'].join('');
      throw new Error(msg);
    }
    return predecessors;
  },
  extract_shortest_path_from_predecessor_list: function (predecessors, d) {
    var nodes = [];
    var u = d;
    var predecessor;
    while (u) {
      nodes.push(u);
      predecessor = predecessors[u];
      u = predecessors[u];
    }
    nodes.reverse();
    return nodes;
  },
  find_path: function (graph, s, d) {
    var predecessors = dijkstra.single_source_shortest_paths(graph, s, d);
    return dijkstra.extract_shortest_path_from_predecessor_list(predecessors, d);
  },
  /**
   * A very naive priority queue implementation.
   */
  PriorityQueue: {
    make: function (opts) {
      var T = dijkstra.PriorityQueue,
        t = {},
        key;
      opts = opts || {};
      for (key in T) {
        if (T.hasOwnProperty(key)) {
          t[key] = T[key];
        }
      }
      t.queue = [];
      t.sorter = opts.sorter || T.default_sorter;
      return t;
    },
    default_sorter: function (a, b) {
      return a.cost - b.cost;
    },
    /**
     * Add a new item to the queue and ensure the highest priority element
     * is at the front of the queue.
     */
    push: function (value, cost) {
      var item = {
        value: value,
        cost: cost
      };
      this.queue.push(item);
      this.queue.sort(this.sorter);
    },
    /**
     * Return the highest priority element in the queue.
     */
    pop: function () {
      return this.queue.shift();
    },
    empty: function () {
      return this.queue.length === 0;
    }
  }
};

// node.js module exports
if (true) {
  module.exports = dijkstra;
}

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/browser.js"
/*!****************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/browser.js ***!
  \****************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const canPromise = __webpack_require__(/*! ./can-promise */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/can-promise.js");
const QRCode = __webpack_require__(/*! ./core/qrcode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/qrcode.js");
const CanvasRenderer = __webpack_require__(/*! ./renderer/canvas */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/canvas.js");
const SvgRenderer = __webpack_require__(/*! ./renderer/svg-tag.js */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/svg-tag.js");
function renderCanvas(renderFunc, canvas, text, opts, cb) {
  const args = [].slice.call(arguments, 1);
  const argsNum = args.length;
  const isLastArgCb = typeof args[argsNum - 1] === 'function';
  if (!isLastArgCb && !canPromise()) {
    throw new Error('Callback required as last argument');
  }
  if (isLastArgCb) {
    if (argsNum < 2) {
      throw new Error('Too few arguments provided');
    }
    if (argsNum === 2) {
      cb = text;
      text = canvas;
      canvas = opts = undefined;
    } else if (argsNum === 3) {
      if (canvas.getContext && typeof cb === 'undefined') {
        cb = opts;
        opts = undefined;
      } else {
        cb = opts;
        opts = text;
        text = canvas;
        canvas = undefined;
      }
    }
  } else {
    if (argsNum < 1) {
      throw new Error('Too few arguments provided');
    }
    if (argsNum === 1) {
      text = canvas;
      canvas = opts = undefined;
    } else if (argsNum === 2 && !canvas.getContext) {
      opts = text;
      text = canvas;
      canvas = undefined;
    }
    return new Promise(function (resolve, reject) {
      try {
        const data = QRCode.create(text, opts);
        resolve(renderFunc(data, canvas, opts));
      } catch (e) {
        reject(e);
      }
    });
  }
  try {
    const data = QRCode.create(text, opts);
    cb(null, renderFunc(data, canvas, opts));
  } catch (e) {
    cb(e);
  }
}
exports.create = QRCode.create;
exports.toCanvas = renderCanvas.bind(null, CanvasRenderer.render);
exports.toDataURL = renderCanvas.bind(null, CanvasRenderer.renderToDataURL);

// only svg for now.
exports.toString = renderCanvas.bind(null, function (data, _, opts) {
  return SvgRenderer.render(data, opts);
});

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/can-promise.js"
/*!********************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/can-promise.js ***!
  \********************************************************************************/
(module) {

// can-promise has a crash in some versions of react native that dont have
// standard global objects
// https://github.com/soldair/node-qrcode/issues/157

module.exports = function () {
  return typeof Promise === 'function' && Promise.prototype && Promise.prototype.then;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/alignment-pattern.js"
/*!*******************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/alignment-pattern.js ***!
  \*******************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

/**
 * Alignment pattern are fixed reference pattern in defined positions
 * in a matrix symbology, which enables the decode software to re-synchronise
 * the coordinate mapping of the image modules in the event of moderate amounts
 * of distortion of the image.
 *
 * Alignment patterns are present only in QR Code symbols of version 2 or larger
 * and their number depends on the symbol version.
 */

const getSymbolSize = (__webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js").getSymbolSize);

/**
 * Calculate the row/column coordinates of the center module of each alignment pattern
 * for the specified QR Code version.
 *
 * The alignment patterns are positioned symmetrically on either side of the diagonal
 * running from the top left corner of the symbol to the bottom right corner.
 *
 * Since positions are simmetrical only half of the coordinates are returned.
 * Each item of the array will represent in turn the x and y coordinate.
 * @see {@link getPositions}
 *
 * @param  {Number} version QR Code version
 * @return {Array}          Array of coordinate
 */
exports.getRowColCoords = function getRowColCoords(version) {
  if (version === 1) return [];
  const posCount = Math.floor(version / 7) + 2;
  const size = getSymbolSize(version);
  const intervals = size === 145 ? 26 : Math.ceil((size - 13) / (2 * posCount - 2)) * 2;
  const positions = [size - 7]; // Last coord is always (size - 7)

  for (let i = 1; i < posCount - 1; i++) {
    positions[i] = positions[i - 1] - intervals;
  }
  positions.push(6); // First coord is always 6

  return positions.reverse();
};

/**
 * Returns an array containing the positions of each alignment pattern.
 * Each array's element represent the center point of the pattern as (x, y) coordinates
 *
 * Coordinates are calculated expanding the row/column coordinates returned by {@link getRowColCoords}
 * and filtering out the items that overlaps with finder pattern
 *
 * @example
 * For a Version 7 symbol {@link getRowColCoords} returns values 6, 22 and 38.
 * The alignment patterns, therefore, are to be centered on (row, column)
 * positions (6,22), (22,6), (22,22), (22,38), (38,22), (38,38).
 * Note that the coordinates (6,6), (6,38), (38,6) are occupied by finder patterns
 * and are not therefore used for alignment patterns.
 *
 * let pos = getPositions(7)
 * // [[6,22], [22,6], [22,22], [22,38], [38,22], [38,38]]
 *
 * @param  {Number} version QR Code version
 * @return {Array}          Array of coordinates
 */
exports.getPositions = function getPositions(version) {
  const coords = [];
  const pos = exports.getRowColCoords(version);
  const posLength = pos.length;
  for (let i = 0; i < posLength; i++) {
    for (let j = 0; j < posLength; j++) {
      // Skip if position is occupied by finder patterns
      if (i === 0 && j === 0 ||
      // top-left
      i === 0 && j === posLength - 1 ||
      // bottom-left
      i === posLength - 1 && j === 0) {
        // top-right
        continue;
      }
      coords.push([pos[i], pos[j]]);
    }
  }
  return coords;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/alphanumeric-data.js"
/*!*******************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/alphanumeric-data.js ***!
  \*******************************************************************************************/
(module, __unused_webpack_exports, __webpack_require__) {

const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");

/**
 * Array of characters available in alphanumeric mode
 *
 * As per QR Code specification, to each character
 * is assigned a value from 0 to 44 which in this case coincides
 * with the array index
 *
 * @type {Array}
 */
const ALPHA_NUM_CHARS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', ' ', '$', '%', '*', '+', '-', '.', '/', ':'];
function AlphanumericData(data) {
  this.mode = Mode.ALPHANUMERIC;
  this.data = data;
}
AlphanumericData.getBitsLength = function getBitsLength(length) {
  return 11 * Math.floor(length / 2) + 6 * (length % 2);
};
AlphanumericData.prototype.getLength = function getLength() {
  return this.data.length;
};
AlphanumericData.prototype.getBitsLength = function getBitsLength() {
  return AlphanumericData.getBitsLength(this.data.length);
};
AlphanumericData.prototype.write = function write(bitBuffer) {
  let i;

  // Input data characters are divided into groups of two characters
  // and encoded as 11-bit binary codes.
  for (i = 0; i + 2 <= this.data.length; i += 2) {
    // The character value of the first character is multiplied by 45
    let value = ALPHA_NUM_CHARS.indexOf(this.data[i]) * 45;

    // The character value of the second digit is added to the product
    value += ALPHA_NUM_CHARS.indexOf(this.data[i + 1]);

    // The sum is then stored as 11-bit binary number
    bitBuffer.put(value, 11);
  }

  // If the number of input data characters is not a multiple of two,
  // the character value of the final character is encoded as a 6-bit binary number.
  if (this.data.length % 2) {
    bitBuffer.put(ALPHA_NUM_CHARS.indexOf(this.data[i]), 6);
  }
};
module.exports = AlphanumericData;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/bit-buffer.js"
/*!************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/bit-buffer.js ***!
  \************************************************************************************/
(module) {

function BitBuffer() {
  this.buffer = [];
  this.length = 0;
}
BitBuffer.prototype = {
  get: function (index) {
    const bufIndex = Math.floor(index / 8);
    return (this.buffer[bufIndex] >>> 7 - index % 8 & 1) === 1;
  },
  put: function (num, length) {
    for (let i = 0; i < length; i++) {
      this.putBit((num >>> length - i - 1 & 1) === 1);
    }
  },
  getLengthInBits: function () {
    return this.length;
  },
  putBit: function (bit) {
    const bufIndex = Math.floor(this.length / 8);
    if (this.buffer.length <= bufIndex) {
      this.buffer.push(0);
    }
    if (bit) {
      this.buffer[bufIndex] |= 0x80 >>> this.length % 8;
    }
    this.length++;
  }
};
module.exports = BitBuffer;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/bit-matrix.js"
/*!************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/bit-matrix.js ***!
  \************************************************************************************/
(module) {

/**
 * Helper class to handle QR Code symbol modules
 *
 * @param {Number} size Symbol size
 */
function BitMatrix(size) {
  if (!size || size < 1) {
    throw new Error('BitMatrix size must be defined and greater than 0');
  }
  this.size = size;
  this.data = new Uint8Array(size * size);
  this.reservedBit = new Uint8Array(size * size);
}

/**
 * Set bit value at specified location
 * If reserved flag is set, this bit will be ignored during masking process
 *
 * @param {Number}  row
 * @param {Number}  col
 * @param {Boolean} value
 * @param {Boolean} reserved
 */
BitMatrix.prototype.set = function (row, col, value, reserved) {
  const index = row * this.size + col;
  this.data[index] = value;
  if (reserved) this.reservedBit[index] = true;
};

/**
 * Returns bit value at specified location
 *
 * @param  {Number}  row
 * @param  {Number}  col
 * @return {Boolean}
 */
BitMatrix.prototype.get = function (row, col) {
  return this.data[row * this.size + col];
};

/**
 * Applies xor operator at specified location
 * (used during masking process)
 *
 * @param {Number}  row
 * @param {Number}  col
 * @param {Boolean} value
 */
BitMatrix.prototype.xor = function (row, col, value) {
  this.data[row * this.size + col] ^= value;
};

/**
 * Check if bit at specified location is reserved
 *
 * @param {Number}   row
 * @param {Number}   col
 * @return {Boolean}
 */
BitMatrix.prototype.isReserved = function (row, col) {
  return this.reservedBit[row * this.size + col];
};
module.exports = BitMatrix;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/byte-data.js"
/*!***********************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/byte-data.js ***!
  \***********************************************************************************/
(module, __unused_webpack_exports, __webpack_require__) {

const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");
function ByteData(data) {
  this.mode = Mode.BYTE;
  if (typeof data === 'string') {
    this.data = new TextEncoder().encode(data);
  } else {
    this.data = new Uint8Array(data);
  }
}
ByteData.getBitsLength = function getBitsLength(length) {
  return length * 8;
};
ByteData.prototype.getLength = function getLength() {
  return this.data.length;
};
ByteData.prototype.getBitsLength = function getBitsLength() {
  return ByteData.getBitsLength(this.data.length);
};
ByteData.prototype.write = function (bitBuffer) {
  for (let i = 0, l = this.data.length; i < l; i++) {
    bitBuffer.put(this.data[i], 8);
  }
};
module.exports = ByteData;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-code.js"
/*!***********************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-code.js ***!
  \***********************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const ECLevel = __webpack_require__(/*! ./error-correction-level */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-level.js");
const EC_BLOCKS_TABLE = [
// L  M  Q  H
1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 2, 2, 4, 1, 2, 4, 4, 2, 4, 4, 4, 2, 4, 6, 5, 2, 4, 6, 6, 2, 5, 8, 8, 4, 5, 8, 8, 4, 5, 8, 11, 4, 8, 10, 11, 4, 9, 12, 16, 4, 9, 16, 16, 6, 10, 12, 18, 6, 10, 17, 16, 6, 11, 16, 19, 6, 13, 18, 21, 7, 14, 21, 25, 8, 16, 20, 25, 8, 17, 23, 25, 9, 17, 23, 34, 9, 18, 25, 30, 10, 20, 27, 32, 12, 21, 29, 35, 12, 23, 34, 37, 12, 25, 34, 40, 13, 26, 35, 42, 14, 28, 38, 45, 15, 29, 40, 48, 16, 31, 43, 51, 17, 33, 45, 54, 18, 35, 48, 57, 19, 37, 51, 60, 19, 38, 53, 63, 20, 40, 56, 66, 21, 43, 59, 70, 22, 45, 62, 74, 24, 47, 65, 77, 25, 49, 68, 81];
const EC_CODEWORDS_TABLE = [
// L  M  Q  H
7, 10, 13, 17, 10, 16, 22, 28, 15, 26, 36, 44, 20, 36, 52, 64, 26, 48, 72, 88, 36, 64, 96, 112, 40, 72, 108, 130, 48, 88, 132, 156, 60, 110, 160, 192, 72, 130, 192, 224, 80, 150, 224, 264, 96, 176, 260, 308, 104, 198, 288, 352, 120, 216, 320, 384, 132, 240, 360, 432, 144, 280, 408, 480, 168, 308, 448, 532, 180, 338, 504, 588, 196, 364, 546, 650, 224, 416, 600, 700, 224, 442, 644, 750, 252, 476, 690, 816, 270, 504, 750, 900, 300, 560, 810, 960, 312, 588, 870, 1050, 336, 644, 952, 1110, 360, 700, 1020, 1200, 390, 728, 1050, 1260, 420, 784, 1140, 1350, 450, 812, 1200, 1440, 480, 868, 1290, 1530, 510, 924, 1350, 1620, 540, 980, 1440, 1710, 570, 1036, 1530, 1800, 570, 1064, 1590, 1890, 600, 1120, 1680, 1980, 630, 1204, 1770, 2100, 660, 1260, 1860, 2220, 720, 1316, 1950, 2310, 750, 1372, 2040, 2430];

/**
 * Returns the number of error correction block that the QR Code should contain
 * for the specified version and error correction level.
 *
 * @param  {Number} version              QR Code version
 * @param  {Number} errorCorrectionLevel Error correction level
 * @return {Number}                      Number of error correction blocks
 */
exports.getBlocksCount = function getBlocksCount(version, errorCorrectionLevel) {
  switch (errorCorrectionLevel) {
    case ECLevel.L:
      return EC_BLOCKS_TABLE[(version - 1) * 4 + 0];
    case ECLevel.M:
      return EC_BLOCKS_TABLE[(version - 1) * 4 + 1];
    case ECLevel.Q:
      return EC_BLOCKS_TABLE[(version - 1) * 4 + 2];
    case ECLevel.H:
      return EC_BLOCKS_TABLE[(version - 1) * 4 + 3];
    default:
      return undefined;
  }
};

/**
 * Returns the number of error correction codewords to use for the specified
 * version and error correction level.
 *
 * @param  {Number} version              QR Code version
 * @param  {Number} errorCorrectionLevel Error correction level
 * @return {Number}                      Number of error correction codewords
 */
exports.getTotalCodewordsCount = function getTotalCodewordsCount(version, errorCorrectionLevel) {
  switch (errorCorrectionLevel) {
    case ECLevel.L:
      return EC_CODEWORDS_TABLE[(version - 1) * 4 + 0];
    case ECLevel.M:
      return EC_CODEWORDS_TABLE[(version - 1) * 4 + 1];
    case ECLevel.Q:
      return EC_CODEWORDS_TABLE[(version - 1) * 4 + 2];
    case ECLevel.H:
      return EC_CODEWORDS_TABLE[(version - 1) * 4 + 3];
    default:
      return undefined;
  }
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-level.js"
/*!************************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-level.js ***!
  \************************************************************************************************/
(__unused_webpack_module, exports) {

exports.L = {
  bit: 1
};
exports.M = {
  bit: 0
};
exports.Q = {
  bit: 3
};
exports.H = {
  bit: 2
};
function fromString(string) {
  if (typeof string !== 'string') {
    throw new Error('Param is not a string');
  }
  const lcStr = string.toLowerCase();
  switch (lcStr) {
    case 'l':
    case 'low':
      return exports.L;
    case 'm':
    case 'medium':
      return exports.M;
    case 'q':
    case 'quartile':
      return exports.Q;
    case 'h':
    case 'high':
      return exports.H;
    default:
      throw new Error('Unknown EC Level: ' + string);
  }
}
exports.isValid = function isValid(level) {
  return level && typeof level.bit !== 'undefined' && level.bit >= 0 && level.bit < 4;
};
exports.from = function from(value, defaultValue) {
  if (exports.isValid(value)) {
    return value;
  }
  try {
    return fromString(value);
  } catch (e) {
    return defaultValue;
  }
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/finder-pattern.js"
/*!****************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/finder-pattern.js ***!
  \****************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const getSymbolSize = (__webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js").getSymbolSize);
const FINDER_PATTERN_SIZE = 7;

/**
 * Returns an array containing the positions of each finder pattern.
 * Each array's element represent the top-left point of the pattern as (x, y) coordinates
 *
 * @param  {Number} version QR Code version
 * @return {Array}          Array of coordinates
 */
exports.getPositions = function getPositions(version) {
  const size = getSymbolSize(version);
  return [
  // top-left
  [0, 0],
  // top-right
  [size - FINDER_PATTERN_SIZE, 0],
  // bottom-left
  [0, size - FINDER_PATTERN_SIZE]];
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/format-info.js"
/*!*************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/format-info.js ***!
  \*************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js");
const G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
const G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
const G15_BCH = Utils.getBCHDigit(G15);

/**
 * Returns format information with relative error correction bits
 *
 * The format information is a 15-bit sequence containing 5 data bits,
 * with 10 error correction bits calculated using the (15, 5) BCH code.
 *
 * @param  {Number} errorCorrectionLevel Error correction level
 * @param  {Number} mask                 Mask pattern
 * @return {Number}                      Encoded format information bits
 */
exports.getEncodedBits = function getEncodedBits(errorCorrectionLevel, mask) {
  const data = errorCorrectionLevel.bit << 3 | mask;
  let d = data << 10;
  while (Utils.getBCHDigit(d) - G15_BCH >= 0) {
    d ^= G15 << Utils.getBCHDigit(d) - G15_BCH;
  }

  // xor final data with mask pattern in order to ensure that
  // no combination of Error Correction Level and data mask pattern
  // will result in an all-zero data string
  return (data << 10 | d) ^ G15_MASK;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/galois-field.js"
/*!**************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/galois-field.js ***!
  \**************************************************************************************/
(__unused_webpack_module, exports) {

const EXP_TABLE = new Uint8Array(512);
const LOG_TABLE = new Uint8Array(256)
/**
 * Precompute the log and anti-log tables for faster computation later
 *
 * For each possible value in the galois field 2^8, we will pre-compute
 * the logarithm and anti-logarithm (exponential) of this value
 *
 * ref {@link https://en.wikiversity.org/wiki/Reed%E2%80%93Solomon_codes_for_coders#Introduction_to_mathematical_fields}
 */;
(function initTables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x;
    LOG_TABLE[x] = i;
    x <<= 1; // multiply by 2

    // The QR code specification says to use byte-wise modulo 100011101 arithmetic.
    // This means that when a number is 256 or larger, it should be XORed with 0x11D.
    if (x & 0x100) {
      // similar to x >= 256, but a lot faster (because 0x100 == 256)
      x ^= 0x11D;
    }
  }

  // Optimization: double the size of the anti-log table so that we don't need to mod 255 to
  // stay inside the bounds (because we will mainly use this table for the multiplication of
  // two GF numbers, no more).
  // @see {@link mul}
  for (let i = 255; i < 512; i++) {
    EXP_TABLE[i] = EXP_TABLE[i - 255];
  }
})();

/**
 * Returns log value of n inside Galois Field
 *
 * @param  {Number} n
 * @return {Number}
 */
exports.log = function log(n) {
  if (n < 1) throw new Error('log(' + n + ')');
  return LOG_TABLE[n];
};

/**
 * Returns anti-log value of n inside Galois Field
 *
 * @param  {Number} n
 * @return {Number}
 */
exports.exp = function exp(n) {
  return EXP_TABLE[n];
};

/**
 * Multiplies two number inside Galois Field
 *
 * @param  {Number} x
 * @param  {Number} y
 * @return {Number}
 */
exports.mul = function mul(x, y) {
  if (x === 0 || y === 0) return 0;

  // should be EXP_TABLE[(LOG_TABLE[x] + LOG_TABLE[y]) % 255] if EXP_TABLE wasn't oversized
  // @see {@link initTables}
  return EXP_TABLE[LOG_TABLE[x] + LOG_TABLE[y]];
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/kanji-data.js"
/*!************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/kanji-data.js ***!
  \************************************************************************************/
(module, __unused_webpack_exports, __webpack_require__) {

const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");
const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js");
function KanjiData(data) {
  this.mode = Mode.KANJI;
  this.data = data;
}
KanjiData.getBitsLength = function getBitsLength(length) {
  return length * 13;
};
KanjiData.prototype.getLength = function getLength() {
  return this.data.length;
};
KanjiData.prototype.getBitsLength = function getBitsLength() {
  return KanjiData.getBitsLength(this.data.length);
};
KanjiData.prototype.write = function (bitBuffer) {
  let i;

  // In the Shift JIS system, Kanji characters are represented by a two byte combination.
  // These byte values are shifted from the JIS X 0208 values.
  // JIS X 0208 gives details of the shift coded representation.
  for (i = 0; i < this.data.length; i++) {
    let value = Utils.toSJIS(this.data[i]);

    // For characters with Shift JIS values from 0x8140 to 0x9FFC:
    if (value >= 0x8140 && value <= 0x9FFC) {
      // Subtract 0x8140 from Shift JIS value
      value -= 0x8140;

      // For characters with Shift JIS values from 0xE040 to 0xEBBF
    } else if (value >= 0xE040 && value <= 0xEBBF) {
      // Subtract 0xC140 from Shift JIS value
      value -= 0xC140;
    } else {
      throw new Error('Invalid SJIS character: ' + this.data[i] + '\n' + 'Make sure your charset is UTF-8');
    }

    // Multiply most significant byte of result by 0xC0
    // and add least significant byte to product
    value = (value >>> 8 & 0xff) * 0xC0 + (value & 0xff);

    // Convert result to a 13-bit binary string
    bitBuffer.put(value, 13);
  }
};
module.exports = KanjiData;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mask-pattern.js"
/*!**************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mask-pattern.js ***!
  \**************************************************************************************/
(__unused_webpack_module, exports) {

/**
 * Data mask pattern reference
 * @type {Object}
 */
exports.Patterns = {
  PATTERN000: 0,
  PATTERN001: 1,
  PATTERN010: 2,
  PATTERN011: 3,
  PATTERN100: 4,
  PATTERN101: 5,
  PATTERN110: 6,
  PATTERN111: 7
};

/**
 * Weighted penalty scores for the undesirable features
 * @type {Object}
 */
const PenaltyScores = {
  N1: 3,
  N2: 3,
  N3: 40,
  N4: 10
};

/**
 * Check if mask pattern value is valid
 *
 * @param  {Number}  mask    Mask pattern
 * @return {Boolean}         true if valid, false otherwise
 */
exports.isValid = function isValid(mask) {
  return mask != null && mask !== '' && !isNaN(mask) && mask >= 0 && mask <= 7;
};

/**
 * Returns mask pattern from a value.
 * If value is not valid, returns undefined
 *
 * @param  {Number|String} value        Mask pattern value
 * @return {Number}                     Valid mask pattern or undefined
 */
exports.from = function from(value) {
  return exports.isValid(value) ? parseInt(value, 10) : undefined;
};

/**
* Find adjacent modules in row/column with the same color
* and assign a penalty value.
*
* Points: N1 + i
* i is the amount by which the number of adjacent modules of the same color exceeds 5
*/
exports.getPenaltyN1 = function getPenaltyN1(data) {
  const size = data.size;
  let points = 0;
  let sameCountCol = 0;
  let sameCountRow = 0;
  let lastCol = null;
  let lastRow = null;
  for (let row = 0; row < size; row++) {
    sameCountCol = sameCountRow = 0;
    lastCol = lastRow = null;
    for (let col = 0; col < size; col++) {
      let module = data.get(row, col);
      if (module === lastCol) {
        sameCountCol++;
      } else {
        if (sameCountCol >= 5) points += PenaltyScores.N1 + (sameCountCol - 5);
        lastCol = module;
        sameCountCol = 1;
      }
      module = data.get(col, row);
      if (module === lastRow) {
        sameCountRow++;
      } else {
        if (sameCountRow >= 5) points += PenaltyScores.N1 + (sameCountRow - 5);
        lastRow = module;
        sameCountRow = 1;
      }
    }
    if (sameCountCol >= 5) points += PenaltyScores.N1 + (sameCountCol - 5);
    if (sameCountRow >= 5) points += PenaltyScores.N1 + (sameCountRow - 5);
  }
  return points;
};

/**
 * Find 2x2 blocks with the same color and assign a penalty value
 *
 * Points: N2 * (m - 1) * (n - 1)
 */
exports.getPenaltyN2 = function getPenaltyN2(data) {
  const size = data.size;
  let points = 0;
  for (let row = 0; row < size - 1; row++) {
    for (let col = 0; col < size - 1; col++) {
      const last = data.get(row, col) + data.get(row, col + 1) + data.get(row + 1, col) + data.get(row + 1, col + 1);
      if (last === 4 || last === 0) points++;
    }
  }
  return points * PenaltyScores.N2;
};

/**
 * Find 1:1:3:1:1 ratio (dark:light:dark:light:dark) pattern in row/column,
 * preceded or followed by light area 4 modules wide
 *
 * Points: N3 * number of pattern found
 */
exports.getPenaltyN3 = function getPenaltyN3(data) {
  const size = data.size;
  let points = 0;
  let bitsCol = 0;
  let bitsRow = 0;
  for (let row = 0; row < size; row++) {
    bitsCol = bitsRow = 0;
    for (let col = 0; col < size; col++) {
      bitsCol = bitsCol << 1 & 0x7FF | data.get(row, col);
      if (col >= 10 && (bitsCol === 0x5D0 || bitsCol === 0x05D)) points++;
      bitsRow = bitsRow << 1 & 0x7FF | data.get(col, row);
      if (col >= 10 && (bitsRow === 0x5D0 || bitsRow === 0x05D)) points++;
    }
  }
  return points * PenaltyScores.N3;
};

/**
 * Calculate proportion of dark modules in entire symbol
 *
 * Points: N4 * k
 *
 * k is the rating of the deviation of the proportion of dark modules
 * in the symbol from 50% in steps of 5%
 */
exports.getPenaltyN4 = function getPenaltyN4(data) {
  let darkCount = 0;
  const modulesCount = data.data.length;
  for (let i = 0; i < modulesCount; i++) darkCount += data.data[i];
  const k = Math.abs(Math.ceil(darkCount * 100 / modulesCount / 5) - 10);
  return k * PenaltyScores.N4;
};

/**
 * Return mask value at given position
 *
 * @param  {Number} maskPattern Pattern reference value
 * @param  {Number} i           Row
 * @param  {Number} j           Column
 * @return {Boolean}            Mask value
 */
function getMaskAt(maskPattern, i, j) {
  switch (maskPattern) {
    case exports.Patterns.PATTERN000:
      return (i + j) % 2 === 0;
    case exports.Patterns.PATTERN001:
      return i % 2 === 0;
    case exports.Patterns.PATTERN010:
      return j % 3 === 0;
    case exports.Patterns.PATTERN011:
      return (i + j) % 3 === 0;
    case exports.Patterns.PATTERN100:
      return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
    case exports.Patterns.PATTERN101:
      return i * j % 2 + i * j % 3 === 0;
    case exports.Patterns.PATTERN110:
      return (i * j % 2 + i * j % 3) % 2 === 0;
    case exports.Patterns.PATTERN111:
      return (i * j % 3 + (i + j) % 2) % 2 === 0;
    default:
      throw new Error('bad maskPattern:' + maskPattern);
  }
}

/**
 * Apply a mask pattern to a BitMatrix
 *
 * @param  {Number}    pattern Pattern reference number
 * @param  {BitMatrix} data    BitMatrix data
 */
exports.applyMask = function applyMask(pattern, data) {
  const size = data.size;
  for (let col = 0; col < size; col++) {
    for (let row = 0; row < size; row++) {
      if (data.isReserved(row, col)) continue;
      data.xor(row, col, getMaskAt(pattern, row, col));
    }
  }
};

/**
 * Returns the best mask pattern for data
 *
 * @param  {BitMatrix} data
 * @return {Number} Mask pattern reference number
 */
exports.getBestMask = function getBestMask(data, setupFormatFunc) {
  const numPatterns = Object.keys(exports.Patterns).length;
  let bestPattern = 0;
  let lowerPenalty = Infinity;
  for (let p = 0; p < numPatterns; p++) {
    setupFormatFunc(p);
    exports.applyMask(p, data);

    // Calculate penalty
    const penalty = exports.getPenaltyN1(data) + exports.getPenaltyN2(data) + exports.getPenaltyN3(data) + exports.getPenaltyN4(data);

    // Undo previously applied mask
    exports.applyMask(p, data);
    if (penalty < lowerPenalty) {
      lowerPenalty = penalty;
      bestPattern = p;
    }
  }
  return bestPattern;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js"
/*!******************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js ***!
  \******************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const VersionCheck = __webpack_require__(/*! ./version-check */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version-check.js");
const Regex = __webpack_require__(/*! ./regex */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/regex.js");

/**
 * Numeric mode encodes data from the decimal digit set (0 - 9)
 * (byte values 30HEX to 39HEX).
 * Normally, 3 data characters are represented by 10 bits.
 *
 * @type {Object}
 */
exports.NUMERIC = {
  id: 'Numeric',
  bit: 1 << 0,
  ccBits: [10, 12, 14]
};

/**
 * Alphanumeric mode encodes data from a set of 45 characters,
 * i.e. 10 numeric digits (0 - 9),
 *      26 alphabetic characters (A - Z),
 *   and 9 symbols (SP, $, %, *, +, -, ., /, :).
 * Normally, two input characters are represented by 11 bits.
 *
 * @type {Object}
 */
exports.ALPHANUMERIC = {
  id: 'Alphanumeric',
  bit: 1 << 1,
  ccBits: [9, 11, 13]
};

/**
 * In byte mode, data is encoded at 8 bits per character.
 *
 * @type {Object}
 */
exports.BYTE = {
  id: 'Byte',
  bit: 1 << 2,
  ccBits: [8, 16, 16]
};

/**
 * The Kanji mode efficiently encodes Kanji characters in accordance with
 * the Shift JIS system based on JIS X 0208.
 * The Shift JIS values are shifted from the JIS X 0208 values.
 * JIS X 0208 gives details of the shift coded representation.
 * Each two-byte character value is compacted to a 13-bit binary codeword.
 *
 * @type {Object}
 */
exports.KANJI = {
  id: 'Kanji',
  bit: 1 << 3,
  ccBits: [8, 10, 12]
};

/**
 * Mixed mode will contain a sequences of data in a combination of any of
 * the modes described above
 *
 * @type {Object}
 */
exports.MIXED = {
  bit: -1
};

/**
 * Returns the number of bits needed to store the data length
 * according to QR Code specifications.
 *
 * @param  {Mode}   mode    Data mode
 * @param  {Number} version QR Code version
 * @return {Number}         Number of bits
 */
exports.getCharCountIndicator = function getCharCountIndicator(mode, version) {
  if (!mode.ccBits) throw new Error('Invalid mode: ' + mode);
  if (!VersionCheck.isValid(version)) {
    throw new Error('Invalid version: ' + version);
  }
  if (version >= 1 && version < 10) return mode.ccBits[0];else if (version < 27) return mode.ccBits[1];
  return mode.ccBits[2];
};

/**
 * Returns the most efficient mode to store the specified data
 *
 * @param  {String} dataStr Input data string
 * @return {Mode}           Best mode
 */
exports.getBestModeForData = function getBestModeForData(dataStr) {
  if (Regex.testNumeric(dataStr)) return exports.NUMERIC;else if (Regex.testAlphanumeric(dataStr)) return exports.ALPHANUMERIC;else if (Regex.testKanji(dataStr)) return exports.KANJI;else return exports.BYTE;
};

/**
 * Return mode name as string
 *
 * @param {Mode} mode Mode object
 * @returns {String}  Mode name
 */
exports.toString = function toString(mode) {
  if (mode && mode.id) return mode.id;
  throw new Error('Invalid mode');
};

/**
 * Check if input param is a valid mode object
 *
 * @param   {Mode}    mode Mode object
 * @returns {Boolean} True if valid mode, false otherwise
 */
exports.isValid = function isValid(mode) {
  return mode && mode.bit && mode.ccBits;
};

/**
 * Get mode object from its name
 *
 * @param   {String} string Mode name
 * @returns {Mode}          Mode object
 */
function fromString(string) {
  if (typeof string !== 'string') {
    throw new Error('Param is not a string');
  }
  const lcStr = string.toLowerCase();
  switch (lcStr) {
    case 'numeric':
      return exports.NUMERIC;
    case 'alphanumeric':
      return exports.ALPHANUMERIC;
    case 'kanji':
      return exports.KANJI;
    case 'byte':
      return exports.BYTE;
    default:
      throw new Error('Unknown mode: ' + string);
  }
}

/**
 * Returns mode from a value.
 * If value is not a valid mode, returns defaultValue
 *
 * @param  {Mode|String} value        Encoding mode
 * @param  {Mode}        defaultValue Fallback value
 * @return {Mode}                     Encoding mode
 */
exports.from = function from(value, defaultValue) {
  if (exports.isValid(value)) {
    return value;
  }
  try {
    return fromString(value);
  } catch (e) {
    return defaultValue;
  }
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/numeric-data.js"
/*!**************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/numeric-data.js ***!
  \**************************************************************************************/
(module, __unused_webpack_exports, __webpack_require__) {

const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");
function NumericData(data) {
  this.mode = Mode.NUMERIC;
  this.data = data.toString();
}
NumericData.getBitsLength = function getBitsLength(length) {
  return 10 * Math.floor(length / 3) + (length % 3 ? length % 3 * 3 + 1 : 0);
};
NumericData.prototype.getLength = function getLength() {
  return this.data.length;
};
NumericData.prototype.getBitsLength = function getBitsLength() {
  return NumericData.getBitsLength(this.data.length);
};
NumericData.prototype.write = function write(bitBuffer) {
  let i, group, value;

  // The input data string is divided into groups of three digits,
  // and each group is converted to its 10-bit binary equivalent.
  for (i = 0; i + 3 <= this.data.length; i += 3) {
    group = this.data.substr(i, 3);
    value = parseInt(group, 10);
    bitBuffer.put(value, 10);
  }

  // If the number of input digits is not an exact multiple of three,
  // the final one or two digits are converted to 4 or 7 bits respectively.
  const remainingNum = this.data.length - i;
  if (remainingNum > 0) {
    group = this.data.substr(i);
    value = parseInt(group, 10);
    bitBuffer.put(value, remainingNum * 3 + 1);
  }
};
module.exports = NumericData;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/polynomial.js"
/*!************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/polynomial.js ***!
  \************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const GF = __webpack_require__(/*! ./galois-field */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/galois-field.js");

/**
 * Multiplies two polynomials inside Galois Field
 *
 * @param  {Uint8Array} p1 Polynomial
 * @param  {Uint8Array} p2 Polynomial
 * @return {Uint8Array}    Product of p1 and p2
 */
exports.mul = function mul(p1, p2) {
  const coeff = new Uint8Array(p1.length + p2.length - 1);
  for (let i = 0; i < p1.length; i++) {
    for (let j = 0; j < p2.length; j++) {
      coeff[i + j] ^= GF.mul(p1[i], p2[j]);
    }
  }
  return coeff;
};

/**
 * Calculate the remainder of polynomials division
 *
 * @param  {Uint8Array} divident Polynomial
 * @param  {Uint8Array} divisor  Polynomial
 * @return {Uint8Array}          Remainder
 */
exports.mod = function mod(divident, divisor) {
  let result = new Uint8Array(divident);
  while (result.length - divisor.length >= 0) {
    const coeff = result[0];
    for (let i = 0; i < divisor.length; i++) {
      result[i] ^= GF.mul(divisor[i], coeff);
    }

    // remove all zeros from buffer head
    let offset = 0;
    while (offset < result.length && result[offset] === 0) offset++;
    result = result.slice(offset);
  }
  return result;
};

/**
 * Generate an irreducible generator polynomial of specified degree
 * (used by Reed-Solomon encoder)
 *
 * @param  {Number} degree Degree of the generator polynomial
 * @return {Uint8Array}    Buffer containing polynomial coefficients
 */
exports.generateECPolynomial = function generateECPolynomial(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    poly = exports.mul(poly, new Uint8Array([1, GF.exp(i)]));
  }
  return poly;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/qrcode.js"
/*!********************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/qrcode.js ***!
  \********************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js");
const ECLevel = __webpack_require__(/*! ./error-correction-level */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-level.js");
const BitBuffer = __webpack_require__(/*! ./bit-buffer */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/bit-buffer.js");
const BitMatrix = __webpack_require__(/*! ./bit-matrix */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/bit-matrix.js");
const AlignmentPattern = __webpack_require__(/*! ./alignment-pattern */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/alignment-pattern.js");
const FinderPattern = __webpack_require__(/*! ./finder-pattern */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/finder-pattern.js");
const MaskPattern = __webpack_require__(/*! ./mask-pattern */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mask-pattern.js");
const ECCode = __webpack_require__(/*! ./error-correction-code */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-code.js");
const ReedSolomonEncoder = __webpack_require__(/*! ./reed-solomon-encoder */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/reed-solomon-encoder.js");
const Version = __webpack_require__(/*! ./version */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version.js");
const FormatInfo = __webpack_require__(/*! ./format-info */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/format-info.js");
const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");
const Segments = __webpack_require__(/*! ./segments */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/segments.js");

/**
 * QRCode for JavaScript
 *
 * modified by Ryan Day for nodejs support
 * Copyright (c) 2011 Ryan Day
 *
 * Licensed under the MIT license:
 *   http://www.opensource.org/licenses/mit-license.php
 *
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
*/

/**
 * Add finder patterns bits to matrix
 *
 * @param  {BitMatrix} matrix  Modules matrix
 * @param  {Number}    version QR Code version
 */
function setupFinderPattern(matrix, version) {
  const size = matrix.size;
  const pos = FinderPattern.getPositions(version);
  for (let i = 0; i < pos.length; i++) {
    const row = pos[i][0];
    const col = pos[i][1];
    for (let r = -1; r <= 7; r++) {
      if (row + r <= -1 || size <= row + r) continue;
      for (let c = -1; c <= 7; c++) {
        if (col + c <= -1 || size <= col + c) continue;
        if (r >= 0 && r <= 6 && (c === 0 || c === 6) || c >= 0 && c <= 6 && (r === 0 || r === 6) || r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          matrix.set(row + r, col + c, true, true);
        } else {
          matrix.set(row + r, col + c, false, true);
        }
      }
    }
  }
}

/**
 * Add timing pattern bits to matrix
 *
 * Note: this function must be called before {@link setupAlignmentPattern}
 *
 * @param  {BitMatrix} matrix Modules matrix
 */
function setupTimingPattern(matrix) {
  const size = matrix.size;
  for (let r = 8; r < size - 8; r++) {
    const value = r % 2 === 0;
    matrix.set(r, 6, value, true);
    matrix.set(6, r, value, true);
  }
}

/**
 * Add alignment patterns bits to matrix
 *
 * Note: this function must be called after {@link setupTimingPattern}
 *
 * @param  {BitMatrix} matrix  Modules matrix
 * @param  {Number}    version QR Code version
 */
function setupAlignmentPattern(matrix, version) {
  const pos = AlignmentPattern.getPositions(version);
  for (let i = 0; i < pos.length; i++) {
    const row = pos[i][0];
    const col = pos[i][1];
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        if (r === -2 || r === 2 || c === -2 || c === 2 || r === 0 && c === 0) {
          matrix.set(row + r, col + c, true, true);
        } else {
          matrix.set(row + r, col + c, false, true);
        }
      }
    }
  }
}

/**
 * Add version info bits to matrix
 *
 * @param  {BitMatrix} matrix  Modules matrix
 * @param  {Number}    version QR Code version
 */
function setupVersionInfo(matrix, version) {
  const size = matrix.size;
  const bits = Version.getEncodedBits(version);
  let row, col, mod;
  for (let i = 0; i < 18; i++) {
    row = Math.floor(i / 3);
    col = i % 3 + size - 8 - 3;
    mod = (bits >> i & 1) === 1;
    matrix.set(row, col, mod, true);
    matrix.set(col, row, mod, true);
  }
}

/**
 * Add format info bits to matrix
 *
 * @param  {BitMatrix} matrix               Modules matrix
 * @param  {ErrorCorrectionLevel}    errorCorrectionLevel Error correction level
 * @param  {Number}    maskPattern          Mask pattern reference value
 */
function setupFormatInfo(matrix, errorCorrectionLevel, maskPattern) {
  const size = matrix.size;
  const bits = FormatInfo.getEncodedBits(errorCorrectionLevel, maskPattern);
  let i, mod;
  for (i = 0; i < 15; i++) {
    mod = (bits >> i & 1) === 1;

    // vertical
    if (i < 6) {
      matrix.set(i, 8, mod, true);
    } else if (i < 8) {
      matrix.set(i + 1, 8, mod, true);
    } else {
      matrix.set(size - 15 + i, 8, mod, true);
    }

    // horizontal
    if (i < 8) {
      matrix.set(8, size - i - 1, mod, true);
    } else if (i < 9) {
      matrix.set(8, 15 - i - 1 + 1, mod, true);
    } else {
      matrix.set(8, 15 - i - 1, mod, true);
    }
  }

  // fixed module
  matrix.set(size - 8, 8, 1, true);
}

/**
 * Add encoded data bits to matrix
 *
 * @param  {BitMatrix}  matrix Modules matrix
 * @param  {Uint8Array} data   Data codewords
 */
function setupData(matrix, data) {
  const size = matrix.size;
  let inc = -1;
  let row = size - 1;
  let bitIndex = 7;
  let byteIndex = 0;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    while (true) {
      for (let c = 0; c < 2; c++) {
        if (!matrix.isReserved(row, col - c)) {
          let dark = false;
          if (byteIndex < data.length) {
            dark = (data[byteIndex] >>> bitIndex & 1) === 1;
          }
          matrix.set(row, col - c, dark);
          bitIndex--;
          if (bitIndex === -1) {
            byteIndex++;
            bitIndex = 7;
          }
        }
      }
      row += inc;
      if (row < 0 || size <= row) {
        row -= inc;
        inc = -inc;
        break;
      }
    }
  }
}

/**
 * Create encoded codewords from data input
 *
 * @param  {Number}   version              QR Code version
 * @param  {ErrorCorrectionLevel}   errorCorrectionLevel Error correction level
 * @param  {ByteData} data                 Data input
 * @return {Uint8Array}                    Buffer containing encoded codewords
 */
function createData(version, errorCorrectionLevel, segments) {
  // Prepare data buffer
  const buffer = new BitBuffer();
  segments.forEach(function (data) {
    // prefix data with mode indicator (4 bits)
    buffer.put(data.mode.bit, 4);

    // Prefix data with character count indicator.
    // The character count indicator is a string of bits that represents the
    // number of characters that are being encoded.
    // The character count indicator must be placed after the mode indicator
    // and must be a certain number of bits long, depending on the QR version
    // and data mode
    // @see {@link Mode.getCharCountIndicator}.
    buffer.put(data.getLength(), Mode.getCharCountIndicator(data.mode, version));

    // add binary data sequence to buffer
    data.write(buffer);
  });

  // Calculate required number of bits
  const totalCodewords = Utils.getSymbolTotalCodewords(version);
  const ecTotalCodewords = ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);
  const dataTotalCodewordsBits = (totalCodewords - ecTotalCodewords) * 8;

  // Add a terminator.
  // If the bit string is shorter than the total number of required bits,
  // a terminator of up to four 0s must be added to the right side of the string.
  // If the bit string is more than four bits shorter than the required number of bits,
  // add four 0s to the end.
  if (buffer.getLengthInBits() + 4 <= dataTotalCodewordsBits) {
    buffer.put(0, 4);
  }

  // If the bit string is fewer than four bits shorter, add only the number of 0s that
  // are needed to reach the required number of bits.

  // After adding the terminator, if the number of bits in the string is not a multiple of 8,
  // pad the string on the right with 0s to make the string's length a multiple of 8.
  while (buffer.getLengthInBits() % 8 !== 0) {
    buffer.putBit(0);
  }

  // Add pad bytes if the string is still shorter than the total number of required bits.
  // Extend the buffer to fill the data capacity of the symbol corresponding to
  // the Version and Error Correction Level by adding the Pad Codewords 11101100 (0xEC)
  // and 00010001 (0x11) alternately.
  const remainingByte = (dataTotalCodewordsBits - buffer.getLengthInBits()) / 8;
  for (let i = 0; i < remainingByte; i++) {
    buffer.put(i % 2 ? 0x11 : 0xEC, 8);
  }
  return createCodewords(buffer, version, errorCorrectionLevel);
}

/**
 * Encode input data with Reed-Solomon and return codewords with
 * relative error correction bits
 *
 * @param  {BitBuffer} bitBuffer            Data to encode
 * @param  {Number}    version              QR Code version
 * @param  {ErrorCorrectionLevel} errorCorrectionLevel Error correction level
 * @return {Uint8Array}                     Buffer containing encoded codewords
 */
function createCodewords(bitBuffer, version, errorCorrectionLevel) {
  // Total codewords for this QR code version (Data + Error correction)
  const totalCodewords = Utils.getSymbolTotalCodewords(version);

  // Total number of error correction codewords
  const ecTotalCodewords = ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);

  // Total number of data codewords
  const dataTotalCodewords = totalCodewords - ecTotalCodewords;

  // Total number of blocks
  const ecTotalBlocks = ECCode.getBlocksCount(version, errorCorrectionLevel);

  // Calculate how many blocks each group should contain
  const blocksInGroup2 = totalCodewords % ecTotalBlocks;
  const blocksInGroup1 = ecTotalBlocks - blocksInGroup2;
  const totalCodewordsInGroup1 = Math.floor(totalCodewords / ecTotalBlocks);
  const dataCodewordsInGroup1 = Math.floor(dataTotalCodewords / ecTotalBlocks);
  const dataCodewordsInGroup2 = dataCodewordsInGroup1 + 1;

  // Number of EC codewords is the same for both groups
  const ecCount = totalCodewordsInGroup1 - dataCodewordsInGroup1;

  // Initialize a Reed-Solomon encoder with a generator polynomial of degree ecCount
  const rs = new ReedSolomonEncoder(ecCount);
  let offset = 0;
  const dcData = new Array(ecTotalBlocks);
  const ecData = new Array(ecTotalBlocks);
  let maxDataSize = 0;
  const buffer = new Uint8Array(bitBuffer.buffer);

  // Divide the buffer into the required number of blocks
  for (let b = 0; b < ecTotalBlocks; b++) {
    const dataSize = b < blocksInGroup1 ? dataCodewordsInGroup1 : dataCodewordsInGroup2;

    // extract a block of data from buffer
    dcData[b] = buffer.slice(offset, offset + dataSize);

    // Calculate EC codewords for this data block
    ecData[b] = rs.encode(dcData[b]);
    offset += dataSize;
    maxDataSize = Math.max(maxDataSize, dataSize);
  }

  // Create final data
  // Interleave the data and error correction codewords from each block
  const data = new Uint8Array(totalCodewords);
  let index = 0;
  let i, r;

  // Add data codewords
  for (i = 0; i < maxDataSize; i++) {
    for (r = 0; r < ecTotalBlocks; r++) {
      if (i < dcData[r].length) {
        data[index++] = dcData[r][i];
      }
    }
  }

  // Apped EC codewords
  for (i = 0; i < ecCount; i++) {
    for (r = 0; r < ecTotalBlocks; r++) {
      data[index++] = ecData[r][i];
    }
  }
  return data;
}

/**
 * Build QR Code symbol
 *
 * @param  {String} data                 Input string
 * @param  {Number} version              QR Code version
 * @param  {ErrorCorretionLevel} errorCorrectionLevel Error level
 * @param  {MaskPattern} maskPattern     Mask pattern
 * @return {Object}                      Object containing symbol data
 */
function createSymbol(data, version, errorCorrectionLevel, maskPattern) {
  let segments;
  if (Array.isArray(data)) {
    segments = Segments.fromArray(data);
  } else if (typeof data === 'string') {
    let estimatedVersion = version;
    if (!estimatedVersion) {
      const rawSegments = Segments.rawSplit(data);

      // Estimate best version that can contain raw splitted segments
      estimatedVersion = Version.getBestVersionForData(rawSegments, errorCorrectionLevel);
    }

    // Build optimized segments
    // If estimated version is undefined, try with the highest version
    segments = Segments.fromString(data, estimatedVersion || 40);
  } else {
    throw new Error('Invalid data');
  }

  // Get the min version that can contain data
  const bestVersion = Version.getBestVersionForData(segments, errorCorrectionLevel);

  // If no version is found, data cannot be stored
  if (!bestVersion) {
    throw new Error('The amount of data is too big to be stored in a QR Code');
  }

  // If not specified, use min version as default
  if (!version) {
    version = bestVersion;

    // Check if the specified version can contain the data
  } else if (version < bestVersion) {
    throw new Error('\n' + 'The chosen QR Code version cannot contain this amount of data.\n' + 'Minimum version required to store current data is: ' + bestVersion + '.\n');
  }
  const dataBits = createData(version, errorCorrectionLevel, segments);

  // Allocate matrix buffer
  const moduleCount = Utils.getSymbolSize(version);
  const modules = new BitMatrix(moduleCount);

  // Add function modules
  setupFinderPattern(modules, version);
  setupTimingPattern(modules);
  setupAlignmentPattern(modules, version);

  // Add temporary dummy bits for format info just to set them as reserved.
  // This is needed to prevent these bits from being masked by {@link MaskPattern.applyMask}
  // since the masking operation must be performed only on the encoding region.
  // These blocks will be replaced with correct values later in code.
  setupFormatInfo(modules, errorCorrectionLevel, 0);
  if (version >= 7) {
    setupVersionInfo(modules, version);
  }

  // Add data codewords
  setupData(modules, dataBits);
  if (isNaN(maskPattern)) {
    // Find best mask pattern
    maskPattern = MaskPattern.getBestMask(modules, setupFormatInfo.bind(null, modules, errorCorrectionLevel));
  }

  // Apply mask pattern
  MaskPattern.applyMask(maskPattern, modules);

  // Replace format info bits with correct values
  setupFormatInfo(modules, errorCorrectionLevel, maskPattern);
  return {
    modules: modules,
    version: version,
    errorCorrectionLevel: errorCorrectionLevel,
    maskPattern: maskPattern,
    segments: segments
  };
}

/**
 * QR Code
 *
 * @param {String | Array} data                 Input data
 * @param {Object} options                      Optional configurations
 * @param {Number} options.version              QR Code version
 * @param {String} options.errorCorrectionLevel Error correction level
 * @param {Function} options.toSJISFunc         Helper func to convert utf8 to sjis
 */
exports.create = function create(data, options) {
  if (typeof data === 'undefined' || data === '') {
    throw new Error('No input text');
  }
  let errorCorrectionLevel = ECLevel.M;
  let version;
  let mask;
  if (typeof options !== 'undefined') {
    // Use higher error correction level as default
    errorCorrectionLevel = ECLevel.from(options.errorCorrectionLevel, ECLevel.M);
    version = Version.from(options.version);
    mask = MaskPattern.from(options.maskPattern);
    if (options.toSJISFunc) {
      Utils.setToSJISFunction(options.toSJISFunc);
    }
  }
  return createSymbol(data, version, errorCorrectionLevel, mask);
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/reed-solomon-encoder.js"
/*!**********************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/reed-solomon-encoder.js ***!
  \**********************************************************************************************/
(module, __unused_webpack_exports, __webpack_require__) {

const Polynomial = __webpack_require__(/*! ./polynomial */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/polynomial.js");
function ReedSolomonEncoder(degree) {
  this.genPoly = undefined;
  this.degree = degree;
  if (this.degree) this.initialize(this.degree);
}

/**
 * Initialize the encoder.
 * The input param should correspond to the number of error correction codewords.
 *
 * @param  {Number} degree
 */
ReedSolomonEncoder.prototype.initialize = function initialize(degree) {
  // create an irreducible generator polynomial
  this.degree = degree;
  this.genPoly = Polynomial.generateECPolynomial(this.degree);
};

/**
 * Encodes a chunk of data
 *
 * @param  {Uint8Array} data Buffer containing input data
 * @return {Uint8Array}      Buffer containing encoded data
 */
ReedSolomonEncoder.prototype.encode = function encode(data) {
  if (!this.genPoly) {
    throw new Error('Encoder not initialized');
  }

  // Calculate EC for this data block
  // extends data size to data+genPoly size
  const paddedData = new Uint8Array(data.length + this.degree);
  paddedData.set(data);

  // The error correction codewords are the remainder after dividing the data codewords
  // by a generator polynomial
  const remainder = Polynomial.mod(paddedData, this.genPoly);

  // return EC data blocks (last n byte, where n is the degree of genPoly)
  // If coefficients number in remainder are less than genPoly degree,
  // pad with 0s to the left to reach the needed number of coefficients
  const start = this.degree - remainder.length;
  if (start > 0) {
    const buff = new Uint8Array(this.degree);
    buff.set(remainder, start);
    return buff;
  }
  return remainder;
};
module.exports = ReedSolomonEncoder;

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/regex.js"
/*!*******************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/regex.js ***!
  \*******************************************************************************/
(__unused_webpack_module, exports) {

const numeric = '[0-9]+';
const alphanumeric = '[A-Z $%*+\\-./:]+';
let kanji = '(?:[u3000-u303F]|[u3040-u309F]|[u30A0-u30FF]|' + '[uFF00-uFFEF]|[u4E00-u9FAF]|[u2605-u2606]|[u2190-u2195]|u203B|' + '[u2010u2015u2018u2019u2025u2026u201Cu201Du2225u2260]|' + '[u0391-u0451]|[u00A7u00A8u00B1u00B4u00D7u00F7])+';
kanji = kanji.replace(/u/g, '\\u');
const byte = '(?:(?![A-Z0-9 $%*+\\-./:]|' + kanji + ')(?:.|[\r\n]))+';
exports.KANJI = new RegExp(kanji, 'g');
exports.BYTE_KANJI = new RegExp('[^A-Z0-9 $%*+\\-./:]+', 'g');
exports.BYTE = new RegExp(byte, 'g');
exports.NUMERIC = new RegExp(numeric, 'g');
exports.ALPHANUMERIC = new RegExp(alphanumeric, 'g');
const TEST_KANJI = new RegExp('^' + kanji + '$');
const TEST_NUMERIC = new RegExp('^' + numeric + '$');
const TEST_ALPHANUMERIC = new RegExp('^[A-Z0-9 $%*+\\-./:]+$');
exports.testKanji = function testKanji(str) {
  return TEST_KANJI.test(str);
};
exports.testNumeric = function testNumeric(str) {
  return TEST_NUMERIC.test(str);
};
exports.testAlphanumeric = function testAlphanumeric(str) {
  return TEST_ALPHANUMERIC.test(str);
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/segments.js"
/*!**********************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/segments.js ***!
  \**********************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");
const NumericData = __webpack_require__(/*! ./numeric-data */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/numeric-data.js");
const AlphanumericData = __webpack_require__(/*! ./alphanumeric-data */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/alphanumeric-data.js");
const ByteData = __webpack_require__(/*! ./byte-data */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/byte-data.js");
const KanjiData = __webpack_require__(/*! ./kanji-data */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/kanji-data.js");
const Regex = __webpack_require__(/*! ./regex */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/regex.js");
const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js");
const dijkstra = __webpack_require__(/*! dijkstrajs */ "./node_modules/.pnpm/dijkstrajs@1.0.3/node_modules/dijkstrajs/dijkstra.js");

/**
 * Returns UTF8 byte length
 *
 * @param  {String} str Input string
 * @return {Number}     Number of byte
 */
function getStringByteLength(str) {
  return unescape(encodeURIComponent(str)).length;
}

/**
 * Get a list of segments of the specified mode
 * from a string
 *
 * @param  {Mode}   mode Segment mode
 * @param  {String} str  String to process
 * @return {Array}       Array of object with segments data
 */
function getSegments(regex, mode, str) {
  const segments = [];
  let result;
  while ((result = regex.exec(str)) !== null) {
    segments.push({
      data: result[0],
      index: result.index,
      mode: mode,
      length: result[0].length
    });
  }
  return segments;
}

/**
 * Extracts a series of segments with the appropriate
 * modes from a string
 *
 * @param  {String} dataStr Input string
 * @return {Array}          Array of object with segments data
 */
function getSegmentsFromString(dataStr) {
  const numSegs = getSegments(Regex.NUMERIC, Mode.NUMERIC, dataStr);
  const alphaNumSegs = getSegments(Regex.ALPHANUMERIC, Mode.ALPHANUMERIC, dataStr);
  let byteSegs;
  let kanjiSegs;
  if (Utils.isKanjiModeEnabled()) {
    byteSegs = getSegments(Regex.BYTE, Mode.BYTE, dataStr);
    kanjiSegs = getSegments(Regex.KANJI, Mode.KANJI, dataStr);
  } else {
    byteSegs = getSegments(Regex.BYTE_KANJI, Mode.BYTE, dataStr);
    kanjiSegs = [];
  }
  const segs = numSegs.concat(alphaNumSegs, byteSegs, kanjiSegs);
  return segs.sort(function (s1, s2) {
    return s1.index - s2.index;
  }).map(function (obj) {
    return {
      data: obj.data,
      mode: obj.mode,
      length: obj.length
    };
  });
}

/**
 * Returns how many bits are needed to encode a string of
 * specified length with the specified mode
 *
 * @param  {Number} length String length
 * @param  {Mode} mode     Segment mode
 * @return {Number}        Bit length
 */
function getSegmentBitsLength(length, mode) {
  switch (mode) {
    case Mode.NUMERIC:
      return NumericData.getBitsLength(length);
    case Mode.ALPHANUMERIC:
      return AlphanumericData.getBitsLength(length);
    case Mode.KANJI:
      return KanjiData.getBitsLength(length);
    case Mode.BYTE:
      return ByteData.getBitsLength(length);
  }
}

/**
 * Merges adjacent segments which have the same mode
 *
 * @param  {Array} segs Array of object with segments data
 * @return {Array}      Array of object with segments data
 */
function mergeSegments(segs) {
  return segs.reduce(function (acc, curr) {
    const prevSeg = acc.length - 1 >= 0 ? acc[acc.length - 1] : null;
    if (prevSeg && prevSeg.mode === curr.mode) {
      acc[acc.length - 1].data += curr.data;
      return acc;
    }
    acc.push(curr);
    return acc;
  }, []);
}

/**
 * Generates a list of all possible nodes combination which
 * will be used to build a segments graph.
 *
 * Nodes are divided by groups. Each group will contain a list of all the modes
 * in which is possible to encode the given text.
 *
 * For example the text '12345' can be encoded as Numeric, Alphanumeric or Byte.
 * The group for '12345' will contain then 3 objects, one for each
 * possible encoding mode.
 *
 * Each node represents a possible segment.
 *
 * @param  {Array} segs Array of object with segments data
 * @return {Array}      Array of object with segments data
 */
function buildNodes(segs) {
  const nodes = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    switch (seg.mode) {
      case Mode.NUMERIC:
        nodes.push([seg, {
          data: seg.data,
          mode: Mode.ALPHANUMERIC,
          length: seg.length
        }, {
          data: seg.data,
          mode: Mode.BYTE,
          length: seg.length
        }]);
        break;
      case Mode.ALPHANUMERIC:
        nodes.push([seg, {
          data: seg.data,
          mode: Mode.BYTE,
          length: seg.length
        }]);
        break;
      case Mode.KANJI:
        nodes.push([seg, {
          data: seg.data,
          mode: Mode.BYTE,
          length: getStringByteLength(seg.data)
        }]);
        break;
      case Mode.BYTE:
        nodes.push([{
          data: seg.data,
          mode: Mode.BYTE,
          length: getStringByteLength(seg.data)
        }]);
    }
  }
  return nodes;
}

/**
 * Builds a graph from a list of nodes.
 * All segments in each node group will be connected with all the segments of
 * the next group and so on.
 *
 * At each connection will be assigned a weight depending on the
 * segment's byte length.
 *
 * @param  {Array} nodes    Array of object with segments data
 * @param  {Number} version QR Code version
 * @return {Object}         Graph of all possible segments
 */
function buildGraph(nodes, version) {
  const table = {};
  const graph = {
    start: {}
  };
  let prevNodeIds = ['start'];
  for (let i = 0; i < nodes.length; i++) {
    const nodeGroup = nodes[i];
    const currentNodeIds = [];
    for (let j = 0; j < nodeGroup.length; j++) {
      const node = nodeGroup[j];
      const key = '' + i + j;
      currentNodeIds.push(key);
      table[key] = {
        node: node,
        lastCount: 0
      };
      graph[key] = {};
      for (let n = 0; n < prevNodeIds.length; n++) {
        const prevNodeId = prevNodeIds[n];
        if (table[prevNodeId] && table[prevNodeId].node.mode === node.mode) {
          graph[prevNodeId][key] = getSegmentBitsLength(table[prevNodeId].lastCount + node.length, node.mode) - getSegmentBitsLength(table[prevNodeId].lastCount, node.mode);
          table[prevNodeId].lastCount += node.length;
        } else {
          if (table[prevNodeId]) table[prevNodeId].lastCount = node.length;
          graph[prevNodeId][key] = getSegmentBitsLength(node.length, node.mode) + 4 + Mode.getCharCountIndicator(node.mode, version); // switch cost
        }
      }
    }
    prevNodeIds = currentNodeIds;
  }
  for (let n = 0; n < prevNodeIds.length; n++) {
    graph[prevNodeIds[n]].end = 0;
  }
  return {
    map: graph,
    table: table
  };
}

/**
 * Builds a segment from a specified data and mode.
 * If a mode is not specified, the more suitable will be used.
 *
 * @param  {String} data             Input data
 * @param  {Mode | String} modesHint Data mode
 * @return {Segment}                 Segment
 */
function buildSingleSegment(data, modesHint) {
  let mode;
  const bestMode = Mode.getBestModeForData(data);
  mode = Mode.from(modesHint, bestMode);

  // Make sure data can be encoded
  if (mode !== Mode.BYTE && mode.bit < bestMode.bit) {
    throw new Error('"' + data + '"' + ' cannot be encoded with mode ' + Mode.toString(mode) + '.\n Suggested mode is: ' + Mode.toString(bestMode));
  }

  // Use Mode.BYTE if Kanji support is disabled
  if (mode === Mode.KANJI && !Utils.isKanjiModeEnabled()) {
    mode = Mode.BYTE;
  }
  switch (mode) {
    case Mode.NUMERIC:
      return new NumericData(data);
    case Mode.ALPHANUMERIC:
      return new AlphanumericData(data);
    case Mode.KANJI:
      return new KanjiData(data);
    case Mode.BYTE:
      return new ByteData(data);
  }
}

/**
 * Builds a list of segments from an array.
 * Array can contain Strings or Objects with segment's info.
 *
 * For each item which is a string, will be generated a segment with the given
 * string and the more appropriate encoding mode.
 *
 * For each item which is an object, will be generated a segment with the given
 * data and mode.
 * Objects must contain at least the property "data".
 * If property "mode" is not present, the more suitable mode will be used.
 *
 * @param  {Array} array Array of objects with segments data
 * @return {Array}       Array of Segments
 */
exports.fromArray = function fromArray(array) {
  return array.reduce(function (acc, seg) {
    if (typeof seg === 'string') {
      acc.push(buildSingleSegment(seg, null));
    } else if (seg.data) {
      acc.push(buildSingleSegment(seg.data, seg.mode));
    }
    return acc;
  }, []);
};

/**
 * Builds an optimized sequence of segments from a string,
 * which will produce the shortest possible bitstream.
 *
 * @param  {String} data    Input string
 * @param  {Number} version QR Code version
 * @return {Array}          Array of segments
 */
exports.fromString = function fromString(data, version) {
  const segs = getSegmentsFromString(data, Utils.isKanjiModeEnabled());
  const nodes = buildNodes(segs);
  const graph = buildGraph(nodes, version);
  const path = dijkstra.find_path(graph.map, 'start', 'end');
  const optimizedSegs = [];
  for (let i = 1; i < path.length - 1; i++) {
    optimizedSegs.push(graph.table[path[i]].node);
  }
  return exports.fromArray(mergeSegments(optimizedSegs));
};

/**
 * Splits a string in various segments with the modes which
 * best represent their content.
 * The produced segments are far from being optimized.
 * The output of this function is only used to estimate a QR Code version
 * which may contain the data.
 *
 * @param  {string} data Input string
 * @return {Array}       Array of segments
 */
exports.rawSplit = function rawSplit(data) {
  return exports.fromArray(getSegmentsFromString(data, Utils.isKanjiModeEnabled()));
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js"
/*!*******************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js ***!
  \*******************************************************************************/
(__unused_webpack_module, exports) {

let toSJISFunction;
const CODEWORDS_COUNT = [0,
// Not used
26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085, 1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185, 2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706];

/**
 * Returns the QR Code size for the specified version
 *
 * @param  {Number} version QR Code version
 * @return {Number}         size of QR code
 */
exports.getSymbolSize = function getSymbolSize(version) {
  if (!version) throw new Error('"version" cannot be null or undefined');
  if (version < 1 || version > 40) throw new Error('"version" should be in range from 1 to 40');
  return version * 4 + 17;
};

/**
 * Returns the total number of codewords used to store data and EC information.
 *
 * @param  {Number} version QR Code version
 * @return {Number}         Data length in bits
 */
exports.getSymbolTotalCodewords = function getSymbolTotalCodewords(version) {
  return CODEWORDS_COUNT[version];
};

/**
 * Encode data with Bose-Chaudhuri-Hocquenghem
 *
 * @param  {Number} data Value to encode
 * @return {Number}      Encoded value
 */
exports.getBCHDigit = function (data) {
  let digit = 0;
  while (data !== 0) {
    digit++;
    data >>>= 1;
  }
  return digit;
};
exports.setToSJISFunction = function setToSJISFunction(f) {
  if (typeof f !== 'function') {
    throw new Error('"toSJISFunc" is not a valid function.');
  }
  toSJISFunction = f;
};
exports.isKanjiModeEnabled = function () {
  return typeof toSJISFunction !== 'undefined';
};
exports.toSJIS = function toSJIS(kanji) {
  return toSJISFunction(kanji);
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version-check.js"
/*!***************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version-check.js ***!
  \***************************************************************************************/
(__unused_webpack_module, exports) {

/**
 * Check if QR Code version is valid
 *
 * @param  {Number}  version QR Code version
 * @return {Boolean}         true if valid version, false otherwise
 */
exports.isValid = function isValid(version) {
  return !isNaN(version) && version >= 1 && version <= 40;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version.js"
/*!*********************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version.js ***!
  \*********************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/utils.js");
const ECCode = __webpack_require__(/*! ./error-correction-code */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-code.js");
const ECLevel = __webpack_require__(/*! ./error-correction-level */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/error-correction-level.js");
const Mode = __webpack_require__(/*! ./mode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/mode.js");
const VersionCheck = __webpack_require__(/*! ./version-check */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/core/version-check.js");

// Generator polynomial used to encode version information
const G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
const G18_BCH = Utils.getBCHDigit(G18);
function getBestVersionForDataLength(mode, length, errorCorrectionLevel) {
  for (let currentVersion = 1; currentVersion <= 40; currentVersion++) {
    if (length <= exports.getCapacity(currentVersion, errorCorrectionLevel, mode)) {
      return currentVersion;
    }
  }
  return undefined;
}
function getReservedBitsCount(mode, version) {
  // Character count indicator + mode indicator bits
  return Mode.getCharCountIndicator(mode, version) + 4;
}
function getTotalBitsFromDataArray(segments, version) {
  let totalBits = 0;
  segments.forEach(function (data) {
    const reservedBits = getReservedBitsCount(data.mode, version);
    totalBits += reservedBits + data.getBitsLength();
  });
  return totalBits;
}
function getBestVersionForMixedData(segments, errorCorrectionLevel) {
  for (let currentVersion = 1; currentVersion <= 40; currentVersion++) {
    const length = getTotalBitsFromDataArray(segments, currentVersion);
    if (length <= exports.getCapacity(currentVersion, errorCorrectionLevel, Mode.MIXED)) {
      return currentVersion;
    }
  }
  return undefined;
}

/**
 * Returns version number from a value.
 * If value is not a valid version, returns defaultValue
 *
 * @param  {Number|String} value        QR Code version
 * @param  {Number}        defaultValue Fallback value
 * @return {Number}                     QR Code version number
 */
exports.from = function from(value, defaultValue) {
  if (VersionCheck.isValid(value)) {
    return parseInt(value, 10);
  }
  return defaultValue;
};

/**
 * Returns how much data can be stored with the specified QR code version
 * and error correction level
 *
 * @param  {Number} version              QR Code version (1-40)
 * @param  {Number} errorCorrectionLevel Error correction level
 * @param  {Mode}   mode                 Data mode
 * @return {Number}                      Quantity of storable data
 */
exports.getCapacity = function getCapacity(version, errorCorrectionLevel, mode) {
  if (!VersionCheck.isValid(version)) {
    throw new Error('Invalid QR Code version');
  }

  // Use Byte mode as default
  if (typeof mode === 'undefined') mode = Mode.BYTE;

  // Total codewords for this QR code version (Data + Error correction)
  const totalCodewords = Utils.getSymbolTotalCodewords(version);

  // Total number of error correction codewords
  const ecTotalCodewords = ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);

  // Total number of data codewords
  const dataTotalCodewordsBits = (totalCodewords - ecTotalCodewords) * 8;
  if (mode === Mode.MIXED) return dataTotalCodewordsBits;
  const usableBits = dataTotalCodewordsBits - getReservedBitsCount(mode, version);

  // Return max number of storable codewords
  switch (mode) {
    case Mode.NUMERIC:
      return Math.floor(usableBits / 10 * 3);
    case Mode.ALPHANUMERIC:
      return Math.floor(usableBits / 11 * 2);
    case Mode.KANJI:
      return Math.floor(usableBits / 13);
    case Mode.BYTE:
    default:
      return Math.floor(usableBits / 8);
  }
};

/**
 * Returns the minimum version needed to contain the amount of data
 *
 * @param  {Segment} data                    Segment of data
 * @param  {Number} [errorCorrectionLevel=H] Error correction level
 * @param  {Mode} mode                       Data mode
 * @return {Number}                          QR Code version
 */
exports.getBestVersionForData = function getBestVersionForData(data, errorCorrectionLevel) {
  let seg;
  const ecl = ECLevel.from(errorCorrectionLevel, ECLevel.M);
  if (Array.isArray(data)) {
    if (data.length > 1) {
      return getBestVersionForMixedData(data, ecl);
    }
    if (data.length === 0) {
      return 1;
    }
    seg = data[0];
  } else {
    seg = data;
  }
  return getBestVersionForDataLength(seg.mode, seg.getLength(), ecl);
};

/**
 * Returns version information with relative error correction bits
 *
 * The version information is included in QR Code symbols of version 7 or larger.
 * It consists of an 18-bit sequence containing 6 data bits,
 * with 12 error correction bits calculated using the (18, 6) Golay code.
 *
 * @param  {Number} version QR Code version
 * @return {Number}         Encoded version info bits
 */
exports.getEncodedBits = function getEncodedBits(version) {
  if (!VersionCheck.isValid(version) || version < 7) {
    throw new Error('Invalid QR Code version');
  }
  let d = version << 12;
  while (Utils.getBCHDigit(d) - G18_BCH >= 0) {
    d ^= G18 << Utils.getBCHDigit(d) - G18_BCH;
  }
  return version << 12 | d;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/canvas.js"
/*!************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/canvas.js ***!
  \************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/utils.js");
function clearCanvas(ctx, canvas, size) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!canvas.style) canvas.style = {};
  canvas.height = size;
  canvas.width = size;
  canvas.style.height = size + 'px';
  canvas.style.width = size + 'px';
}
function getCanvasElement() {
  try {
    return document.createElement('canvas');
  } catch (e) {
    throw new Error('You need to specify a canvas element');
  }
}
exports.render = function render(qrData, canvas, options) {
  let opts = options;
  let canvasEl = canvas;
  if (typeof opts === 'undefined' && (!canvas || !canvas.getContext)) {
    opts = canvas;
    canvas = undefined;
  }
  if (!canvas) {
    canvasEl = getCanvasElement();
  }
  opts = Utils.getOptions(opts);
  const size = Utils.getImageWidth(qrData.modules.size, opts);
  const ctx = canvasEl.getContext('2d');
  const image = ctx.createImageData(size, size);
  Utils.qrToImageData(image.data, qrData, opts);
  clearCanvas(ctx, canvasEl, size);
  ctx.putImageData(image, 0, 0);
  return canvasEl;
};
exports.renderToDataURL = function renderToDataURL(qrData, canvas, options) {
  let opts = options;
  if (typeof opts === 'undefined' && (!canvas || !canvas.getContext)) {
    opts = canvas;
    canvas = undefined;
  }
  if (!opts) opts = {};
  const canvasEl = exports.render(qrData, canvas, opts);
  const type = opts.type || 'image/png';
  const rendererOpts = opts.rendererOpts || {};
  return canvasEl.toDataURL(type, rendererOpts.quality);
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/svg-tag.js"
/*!*************************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/svg-tag.js ***!
  \*************************************************************************************/
(__unused_webpack_module, exports, __webpack_require__) {

const Utils = __webpack_require__(/*! ./utils */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/utils.js");
function getColorAttrib(color, attrib) {
  const alpha = color.a / 255;
  const str = attrib + '="' + color.hex + '"';
  return alpha < 1 ? str + ' ' + attrib + '-opacity="' + alpha.toFixed(2).slice(1) + '"' : str;
}
function svgCmd(cmd, x, y) {
  let str = cmd + x;
  if (typeof y !== 'undefined') str += ' ' + y;
  return str;
}
function qrToPath(data, size, margin) {
  let path = '';
  let moveBy = 0;
  let newRow = false;
  let lineLength = 0;
  for (let i = 0; i < data.length; i++) {
    const col = Math.floor(i % size);
    const row = Math.floor(i / size);
    if (!col && !newRow) newRow = true;
    if (data[i]) {
      lineLength++;
      if (!(i > 0 && col > 0 && data[i - 1])) {
        path += newRow ? svgCmd('M', col + margin, 0.5 + row + margin) : svgCmd('m', moveBy, 0);
        moveBy = 0;
        newRow = false;
      }
      if (!(col + 1 < size && data[i + 1])) {
        path += svgCmd('h', lineLength);
        lineLength = 0;
      }
    } else {
      moveBy++;
    }
  }
  return path;
}
exports.render = function render(qrData, options, cb) {
  const opts = Utils.getOptions(options);
  const size = qrData.modules.size;
  const data = qrData.modules.data;
  const qrcodesize = size + opts.margin * 2;
  const bg = !opts.color.light.a ? '' : '<path ' + getColorAttrib(opts.color.light, 'fill') + ' d="M0 0h' + qrcodesize + 'v' + qrcodesize + 'H0z"/>';
  const path = '<path ' + getColorAttrib(opts.color.dark, 'stroke') + ' d="' + qrToPath(data, size, opts.margin) + '"/>';
  const viewBox = 'viewBox="' + '0 0 ' + qrcodesize + ' ' + qrcodesize + '"';
  const width = !opts.width ? '' : 'width="' + opts.width + '" height="' + opts.width + '" ';
  const svgTag = '<svg xmlns="http://www.w3.org/2000/svg" ' + width + viewBox + ' shape-rendering="crispEdges">' + bg + path + '</svg>\n';
  if (typeof cb === 'function') {
    cb(null, svgTag);
  }
  return svgTag;
};

/***/ },

/***/ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/utils.js"
/*!***********************************************************************************!*\
  !*** ./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/renderer/utils.js ***!
  \***********************************************************************************/
(__unused_webpack_module, exports) {

function hex2rgba(hex) {
  if (typeof hex === 'number') {
    hex = hex.toString();
  }
  if (typeof hex !== 'string') {
    throw new Error('Color should be defined as hex string');
  }
  let hexCode = hex.slice().replace('#', '').split('');
  if (hexCode.length < 3 || hexCode.length === 5 || hexCode.length > 8) {
    throw new Error('Invalid hex color: ' + hex);
  }

  // Convert from short to long form (fff -> ffffff)
  if (hexCode.length === 3 || hexCode.length === 4) {
    hexCode = Array.prototype.concat.apply([], hexCode.map(function (c) {
      return [c, c];
    }));
  }

  // Add default alpha value
  if (hexCode.length === 6) hexCode.push('F', 'F');
  const hexValue = parseInt(hexCode.join(''), 16);
  return {
    r: hexValue >> 24 & 255,
    g: hexValue >> 16 & 255,
    b: hexValue >> 8 & 255,
    a: hexValue & 255,
    hex: '#' + hexCode.slice(0, 6).join('')
  };
}
exports.getOptions = function getOptions(options) {
  if (!options) options = {};
  if (!options.color) options.color = {};
  const margin = typeof options.margin === 'undefined' || options.margin === null || options.margin < 0 ? 4 : options.margin;
  const width = options.width && options.width >= 21 ? options.width : undefined;
  const scale = options.scale || 4;
  return {
    width: width,
    scale: width ? 4 : scale,
    margin: margin,
    color: {
      dark: hex2rgba(options.color.dark || '#000000ff'),
      light: hex2rgba(options.color.light || '#ffffffff')
    },
    type: options.type,
    rendererOpts: options.rendererOpts || {}
  };
};
exports.getScale = function getScale(qrSize, opts) {
  return opts.width && opts.width >= qrSize + opts.margin * 2 ? opts.width / (qrSize + opts.margin * 2) : opts.scale;
};
exports.getImageWidth = function getImageWidth(qrSize, opts) {
  const scale = exports.getScale(qrSize, opts);
  return Math.floor((qrSize + opts.margin * 2) * scale);
};
exports.qrToImageData = function qrToImageData(imgData, qr, opts) {
  const size = qr.modules.size;
  const data = qr.modules.data;
  const scale = exports.getScale(size, opts);
  const symbolSize = Math.floor((size + opts.margin * 2) * scale);
  const scaledMargin = opts.margin * scale;
  const palette = [opts.color.light, opts.color.dark];
  for (let i = 0; i < symbolSize; i++) {
    for (let j = 0; j < symbolSize; j++) {
      let posDst = (i * symbolSize + j) * 4;
      let pxColor = opts.color.light;
      if (i >= scaledMargin && j >= scaledMargin && i < symbolSize - scaledMargin && j < symbolSize - scaledMargin) {
        const iSrc = Math.floor((i - scaledMargin) / scale);
        const jSrc = Math.floor((j - scaledMargin) / scale);
        pxColor = palette[data[iSrc * size + jSrc] ? 1 : 0];
      }
      imgData[posDst++] = pxColor.r;
      imgData[posDst++] = pxColor.g;
      imgData[posDst++] = pxColor.b;
      imgData[posDst] = pxColor.a;
    }
  }
};

/***/ },

/***/ "./src/common/components/ConfirmModal.tsx"
/*!************************************************!*\
  !*** ./src/common/components/ConfirmModal.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ConfirmModal)
/* harmony export */ });
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/common/app */ "flarum/common/app");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_common_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);



/**
 * Modal de confirmação compartilhado. Substitui o nativo `window.confirm`,
 * que quebra o estilo do admin e não suporta tradução nem variantes danger.
 *
 * Uso:
 *   app.modal.show(ConfirmModal, {
 *     title: 'Excluir cupom',
 *     message: 'Esta ação não pode ser desfeita.',
 *     danger: true,
 *     onConfirm: () => doDelete(),
 *   });
 */
class ConfirmModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1___default()) {
  className() {
    return 'Modal--small MarketplaceConfirmModal';
  }
  title() {
    return this.attrs.title;
  }

  /**
   * Renderiza body + footer juntos. O Modal base do Flarum não expõe slot
   * de footer, então emitimos os botões dentro do mesmo bloco do body.
   */
  content() {
    const danger = !!this.attrs.danger;
    const confirmLabel = this.attrs.confirmLabel || flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.lib.confirm.confirm') || 'Confirmar';
    const cancelLabel = this.attrs.cancelLabel || flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.lib.confirm.cancel') || 'Cancelar';
    return m("div", {
      className: "Modal-body"
    }, m("p", {
      className: "MarketplaceConfirmModal-message"
    }, this.attrs.message), m("div", {
      className: "MarketplaceConfirmModal-actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button",
      onclick: () => this.hide()
    }, cancelLabel), this.attrs.secondaryLabel && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button",
      onclick: () => {
        var _this$attrs$onSeconda, _this$attrs;
        (_this$attrs$onSeconda = (_this$attrs = this.attrs).onSecondary) == null || _this$attrs$onSeconda.call(_this$attrs);
        this.hide();
      }
    }, this.attrs.secondaryLabel), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: 'Button ' + (danger ? 'Button--danger' : 'Button--primary'),
      "data-confirm-action": "confirm",
      onclick: () => {
        this.attrs.onConfirm();
        this.hide();
      }
    }, confirmLabel)));
  }
  oncreate(vnode) {
    super.oncreate(vnode);
    requestAnimationFrame(() => {
      var _this$element$querySe;
      (_this$element$querySe = this.element.querySelector('[data-confirm-action="confirm"]')) == null || _this$element$querySe.focus();
    });
  }
}
flarum.reg.add('ramon-marketplace', 'common/components/ConfirmModal', ConfirmModal);

/***/ },

/***/ "./src/common/components/confirmAsync.ts"
/*!***********************************************!*\
  !*** ./src/common/components/confirmAsync.ts ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   confirmAsync: () => (/* binding */ confirmAsync)
/* harmony export */ });
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/common/app */ "flarum/common/app");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_common_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _ConfirmModal__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./ConfirmModal */ "./src/common/components/ConfirmModal.tsx");


/**
 * Promise-based replacement for `window.confirm()`. Renders the marketplace
 * ConfirmModal and resolves true if the user clicks the confirm button,
 * false otherwise (close, cancel, escape).
 *
 *   if (!(await confirmAsync({ title: 'Excluir', message: '…' }))) return;
 */
function confirmAsync(opts) {
  return new Promise(resolve => {
    let confirmed = false;
    flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().modal.show(_ConfirmModal__WEBPACK_IMPORTED_MODULE_1__["default"], {
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel,
      cancelLabel: opts.cancelLabel,
      danger: opts.danger,
      onConfirm: () => {
        confirmed = true;
        resolve(true);
      }
    });
    // When the modal closes via cancel/X/escape, ModalManager fires
    // onhide on the modal instance — fall back to a delayed resolver.
    const interval = window.setInterval(() => {
      const active = (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().modal).modal;
      if (!active) {
        window.clearInterval(interval);
        if (!confirmed) resolve(false);
      }
    }, 100);
  });
}
flarum.reg.add('ramon-marketplace', 'common/components/confirmAsync', { confirmAsync: confirmAsync, });

/***/ },

/***/ "./src/common/utils/api.ts"
/*!*********************************!*\
  !*** ./src/common/utils/api.ts ***!
  \*********************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   api: () => (/* binding */ api)
/* harmony export */ });
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/common/app */ "flarum/common/app");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_common_app__WEBPACK_IMPORTED_MODULE_0__);


/**
 * Wrapper central de chamadas API. Adiciona um `.catch()` que:
 *
 *   1. Loga TODOS os erros no console (o app não usa console.* em nenhum
 *      outro lugar — era impossível debugar produção).
 *   2. Dispara um alert genérico de "rede" em erros 5xx ou status 0
 *      (timeout/offline). Erros 4xx ficam sem alert global — callers que
 *      já tratam continuam tratando, e quem não trata pelo menos vê algo.
 *   3. Re-lança a Promise rejeitada pra callers manterem seu try/catch
 *      específico (cupom inválido, already_owned, etc).
 *
 * Não afeta callers existentes — só adiciona observabilidade.
 */
function api(method, path, body) {
  // app.forum só fica populado depois de app.boot() — initializers podem
  // tentar chamar api() antes disso (ex: cart boot best-effort). Resolve
  // apiUrl com fallback relativo pra evitar `Cannot read 'attribute' of undefined`.
  const apiUrl = (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default()) && (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum) && typeof (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum).attribute === 'function' ? flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute('apiUrl') : '/api';
  return flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().request({
    method,
    url: apiUrl + path,
    body
  }).catch(e => {
    var _e$status, _e$response, _app$alerts;
    const status = (_e$status = e == null ? void 0 : e.status) != null ? _e$status : 0;
    console.error('[marketplace api]', method, path, {
      status,
      error: e == null || (_e$response = e.response) == null ? void 0 : _e$response.error,
      raw: e
    });
    const isNetworkErr = status === 0 || status >= 500;
    if (isNetworkErr && (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default()) != null && (_app$alerts = (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().alerts)) != null && _app$alerts.show && (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default()) != null && (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().translator)) {
      const code = status >= 500 ? 'network_5xx' : 'network_offline';
      const msg = flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.lib.errors.' + code);
      flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().alerts.show({
        type: 'error',
        dismissible: true
      }, msg || 'Erro de rede. Tente novamente.');
    }
    throw e;
  });
}
flarum.reg.add('ramon-marketplace', 'common/utils/api', { api: api, });

/***/ },

/***/ "./src/common/utils/cartAddFeedback.ts"
/*!*********************************************!*\
  !*** ./src/common/utils/cartAddFeedback.ts ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   cartAddFeedback: () => (/* binding */ cartAddFeedback)
/* harmony export */ });
/**
 * Feedback visual ao adicionar um item ao carrinho.
 *
 * Antes: clique → request → toast no topo da tela. O usuário não sabia que
 * o clique foi captado até o toast aparecer — sensação "brusca" / sem
 * feedback no ponto do clique.
 *
 * Agora: clique → botão dá uma "batida" (pulse + check verde sobreposto) e
 * o ícone do carrinho no header balança. O toast continua, mas vira
 * confirmação textual de algo que já foi visualmente comunicado.
 *
 * Respeitando `prefers-reduced-motion`: aplica só a classe de check sem
 * animação de escala/rotação (CSS decide via @media).
 *
 * Uso:
 *   try {
 *     await cartStore.add(p.id, 1);
 *     cartAddFeedback.success(e.currentTarget as HTMLElement);
 *     app.alerts.show(...);
 *   }
 */

const ADD_BTN_CLASS = 'MpAdd--success';
const CART_ICON_CLASS = 'MpCartIcon--bump';
const ADD_BTN_DURATION_MS = 900;
const CART_ICON_DURATION_MS = 600;
function restart(el, cls, durationMs) {
  el.classList.remove(cls);
  // Força reflow pra que a animação reinicie mesmo em cliques rápidos
  // sucessivos no mesmo botão.
  void el.offsetWidth;
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), durationMs);
}
const cartAddFeedback = {
  /** Feedback no botão que disparou o add + bump no ícone do carrinho. */
  success(btn) {
    if (btn) restart(btn, ADD_BTN_CLASS, ADD_BTN_DURATION_MS);

    // Procura o ícone do carrinho no header (Flarum coloca o CartDropdown
    // dentro de .HeaderSecondary; fallback pra qualquer .CartDropdown).
    // Scope ao .HeaderSecondary primeiro pra não pegar instâncias do
    // dropdown que aparecem em outros lugares (mobile drawer, modal-open
    // duplicate). Se HeaderSecondary não existir (admin panel), fallback
    // pro document — mas o caller só dispara desse path no forum side.
    const root = document.querySelector('#header-secondary') || document;
    const cartIcon = root.querySelector('.CartDropdown .Button-icon') || root.querySelector('.CartDropdown i.fa-shopping-cart');
    if (cartIcon) restart(cartIcon, CART_ICON_CLASS, CART_ICON_DURATION_MS);
  }
};
flarum.reg.add('ramon-marketplace', 'common/utils/cartAddFeedback', { cartAddFeedback: cartAddFeedback, });

/***/ },

/***/ "./src/common/utils/cartPulse.ts"
/*!***************************************!*\
  !*** ./src/common/utils/cartPulse.ts ***!
  \***************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   cartPulse: () => (/* binding */ cartPulse)
/* harmony export */ });
/**
 * Helper de feedback visual para links de carrinho.
 *
 * Comportamento: ao clicar num link/botão de carrinho enquanto o usuário
 * já está na página /cart, dispara uma animação de "pulse" no próprio
 * elemento. Sem isso, o clique parece "não fazer nada" (Mithril detecta
 * mesma rota e não re-renderiza), o que é confuso.
 *
 * Uso: spread {...cartPulse()} num <a>/<button>.
 */
function cartPulse() {
  return {
    onclick: e => {
      var _route$get, _route;
      // Só dispara se já estamos no /cart.
      const path = ((_route$get = (_route = m.route).get) == null ? void 0 : _route$get.call(_route)) || window.location.pathname;
      if (!path || !path.includes('/cart')) return;
      const el = e.currentTarget;
      if (!el) return;
      el.classList.remove('MpCartPulse');
      // Reflow para reiniciar a animação.
      void el.offsetWidth;
      el.classList.add('MpCartPulse');
      setTimeout(() => el.classList.remove('MpCartPulse'), 700);
    }
  };
}
flarum.reg.add('ramon-marketplace', 'common/utils/cartPulse', { cartPulse: cartPulse, });

/***/ },

/***/ "./src/common/utils/cartStore.ts"
/*!***************************************!*\
  !*** ./src/common/utils/cartStore.ts ***!
  \***************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   cartStore: () => (/* binding */ cartStore)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var _api__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./api */ "./src/common/utils/api.ts");

function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }

// Cache persistido em localStorage para que o contador e o estado "não lido"
// apareçam instantaneamente ao recarregar a página, sem esperar o fetch.
const UNREAD_KEY = 'marketplace_cart_unread';
const TOTALS_KEY = 'marketplace_cart_totals';
function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_unused) {
    return fallback;
  }
}
function readUnread() {
  try {
    const v = localStorage.getItem(UNREAD_KEY);
    const n = v ? parseInt(v, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (_unused2) {
    return 0;
  }
}
function writeUnread(n) {
  try {
    if (n > 0) localStorage.setItem(UNREAD_KEY, String(n));else localStorage.removeItem(UNREAD_KEY);
  } catch (_unused3) {
    /* storage disabled */
  }
}
function readTotals() {
  try {
    const v = safeParse(localStorage.getItem(TOTALS_KEY), {});
    return {
      subtotal: Number(v.subtotal) || 0,
      shipping: Number(v.shipping) || 0,
      total: Number(v.total) || 0,
      count: Number(v.count) || 0
    };
  } catch (_unused4) {
    return {
      subtotal: 0,
      shipping: 0,
      total: 0,
      count: 0
    };
  }
}
function writeTotals(t) {
  try {
    if ((t.count || 0) > 0) localStorage.setItem(TOTALS_KEY, JSON.stringify(t));else localStorage.removeItem(TOTALS_KEY);
  } catch (_unused5) {
    /* storage disabled */
  }
}
const state = {
  items: [],
  totals: readTotals(),
  loading: false
};
let unread = readUnread();
const listeners = [];
function emit() {
  listeners.forEach(l => l(state));
  if (typeof m !== 'undefined' && m.redraw) {
    try {
      m.redraw();
    } catch (_unused6) {
      /* not in redraw cycle */
    }
  }
}
const cartStore = {
  get: () => state,
  getUnread: () => unread,
  markSeen() {
    if (unread === 0) return;
    unread = 0;
    writeUnread(0);
    emit();
  },
  subscribe(l) {
    listeners.push(l);
    return () => {
      const i = listeners.indexOf(l);
      if (i > -1) listeners.splice(i, 1);
    };
  },
  async load() {
    state.loading = true;
    emit();
    try {
      var _r$data, _r$totals;
      const r = await (0,_api__WEBPACK_IMPORTED_MODULE_1__.api)('GET', '/marketplace/cart');
      state.items = (_r$data = r.data) != null ? _r$data : [];
      state.totals = (_r$totals = r.totals) != null ? _r$totals : state.totals;
      writeTotals(state.totals);
      if ((state.totals.count || 0) === 0 && unread !== 0) {
        unread = 0;
        writeUnread(0);
      }
    } finally {
      state.loading = false;
      emit();
    }
  },
  async add(productId, quantity, cycle, licenseType) {
    var _r$totals2;
    if (quantity === void 0) {
      quantity = 1;
    }
    // cycle só importa pra produtos com dual-billing — backend ignora
    // pra demais (cai no billing_cycle do produto).
    const body = {
      product_id: productId,
      quantity
    };
    if (cycle === 'monthly' || cycle === 'yearly') body.cycle = cycle;
    if (licenseType === 'extended') body.license_type = 'extended';
    const r = await (0,_api__WEBPACK_IMPORTED_MODULE_1__.api)('POST', '/marketplace/cart/items', body);
    state.totals = (_r$totals2 = r.totals) != null ? _r$totals2 : state.totals;
    writeTotals(state.totals);
    unread = unread + quantity;
    writeUnread(unread);
    await this.load();
    return r;
  },
  async addBundle(bundleId, quantity) {
    var _r$totals3;
    if (quantity === void 0) {
      quantity = 1;
    }
    const r = await (0,_api__WEBPACK_IMPORTED_MODULE_1__.api)('POST', '/marketplace/cart/items', {
      bundle_id: bundleId,
      quantity
    });
    state.totals = (_r$totals3 = r.totals) != null ? _r$totals3 : state.totals;
    writeTotals(state.totals);
    unread = unread + quantity;
    writeUnread(unread);
    await this.load();
    return r;
  },
  async update(itemId, quantity) {
    // Mutação otimista — UI responde imediato. Em caso de falha, reverte
    // pro valor anterior e re-emite pra view voltar ao estado correto.
    const found = state.items.find(i => i.id === itemId);
    const previousQty = found == null ? void 0 : found.quantity;
    try {
      var _r$totals4;
      const r = await (0,_api__WEBPACK_IMPORTED_MODULE_1__.api)('PATCH', "/marketplace/cart/items/".concat(itemId), {
        quantity
      });
      state.totals = (_r$totals4 = r.totals) != null ? _r$totals4 : state.totals;
      writeTotals(state.totals);
      if (found) found.quantity = quantity;
      emit();
      return r;
    } catch (e) {
      if (found && previousQty !== undefined) found.quantity = previousQty;
      emit();
      throw e;
    }
  },
  async remove(itemId) {
    // Snapshot do item pra restaurar em caso de falha (rare mas possível
    // — backend pode retornar 409 se item já foi removido em outra tab).
    const previous = state.items.find(i => i.id === itemId);
    try {
      await (0,_api__WEBPACK_IMPORTED_MODULE_1__.api)('DELETE', "/marketplace/cart/items/".concat(itemId));
      state.items = state.items.filter(i => i.id !== itemId);
      await this.load();
    } catch (e) {
      // Não removeu nada do state ainda, só relança pra caller tratar
      throw e;
    }
  },
  async clear() {
    const previousItems = state.items.slice();
    const previousTotals = _objectSpread({}, state.totals);
    try {
      await (0,_api__WEBPACK_IMPORTED_MODULE_1__.api)('DELETE', '/marketplace/cart');
      state.items = [];
      state.totals = {
        subtotal: 0,
        shipping: 0,
        total: 0,
        count: 0
      };
      writeTotals(state.totals);
      unread = 0;
      writeUnread(0);
      emit();
    } catch (e) {
      // Nada foi mutado ainda (writes vêm DEPOIS do api()), mas se algum
      // efeito colateral disparou, restaura ao estado anterior pra UI
      // não ficar inconsistente.
      state.items = previousItems;
      state.totals = previousTotals;
      emit();
      throw e;
    }
  }
};
flarum.reg.add('ramon-marketplace', 'common/utils/cartStore', { cartStore: cartStore, });

/***/ },

/***/ "./src/common/utils/currency.ts"
/*!**************************************!*\
  !*** ./src/common/utils/currency.ts ***!
  \**************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   currency: () => (/* binding */ currency),
/* harmony export */   formatMoney: () => (/* binding */ formatMoney),
/* harmony export */   formatMoneyParts: () => (/* binding */ formatMoneyParts),
/* harmony export */   isConvertedDisplay: () => (/* binding */ isConvertedDisplay)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/app */ "flarum/common/app");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_app__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Formatação de moeda sensível ao locale do usuário.
 *
 * - Loja armazena tudo na moeda configurada em `marketplace_currency`
 *   (default BRL). É essa que o Stripe cobra.
 * - Quando o locale do usuário é `en/*`, exibimos como USD usando a taxa
 *   `marketplace_fx_usd` definida pelo admin (BRL → USD).
 * - Outros locales caem no símbolo/separadores configurados no admin.
 *
 * IMPORTANTE: a conversão pra USD é só visual. Disclaimer no checkout
 * deve avisar que a cobrança é feita em BRL pela Stripe.
 */

/** Locale ativo do usuário (ex: 'pt-BR', 'en'). */
function locale() {
  var _app$translator, _app$translator$getLo, _data;
  return ((_app$translator = (flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().translator)) == null || (_app$translator$getLo = _app$translator.getLocale) == null ? void 0 : _app$translator$getLo.call(_app$translator)) || ((flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default()) == null || (_data = (flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().data)) == null ? void 0 : _data.locale) || (typeof document !== 'undefined' ? document.documentElement.lang : null) || 'pt-BR';
}

/** True se o locale do usuário é variant de inglês. */
function isEnglish() {
  const loc = locale().toLowerCase();
  return loc === 'en' || loc.startsWith('en-') || loc.startsWith('en_');
}

/** Configuração da loja (vem do backend via Settings/serializeToForum). */
function storeCurrency() {
  var _app$forum$attribute, _app$forum$attribute2, _ref, _app$forum$attribute3, _app$forum$attribute4;
  return {
    symbol: (_app$forum$attribute = flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_currency_symbol')) != null ? _app$forum$attribute : 'R$',
    code: (_app$forum$attribute2 = flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_currency')) != null ? _app$forum$attribute2 : 'BRL',
    position: (_ref = flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_currency_position')) != null ? _ref : 'before',
    decimal: (_app$forum$attribute3 = flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_decimal_separator')) != null ? _app$forum$attribute3 : ',',
    thousand: (_app$forum$attribute4 = flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_thousand_separator')) != null ? _app$forum$attribute4 : '.'
  };
}

/** Taxa de câmbio para o `target` partindo da moeda da loja. */
function fxRate(target) {
  const store = storeCurrency().code.toUpperCase();
  if (store === target.toUpperCase()) return 1;
  if (target === 'USD') {
    const v = flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_fx_usd');
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0.2;
  }
  return 1;
}

/** Decide qual moeda mostrar baseado no locale do usuário. */
function targetCurrency() {
  if (isEnglish()) return 'USD';
  return storeCurrency().code.toUpperCase();
}
function currency() {
  return storeCurrency();
}
function formatMoney(amount) {
  const n = Number(amount) || 0;
  const target = targetCurrency();
  const rate = fxRate(target);
  const converted = n * rate;
  const loc = locale() || 'pt-BR';

  // Intl cuida de símbolo, separadores e posição automaticamente
  // (ex: USD em en-US → "$1,500.00"; BRL em pt-BR → "R$ 1.500,00").
  try {
    return new Intl.NumberFormat(loc, {
      style: 'currency',
      currency: target,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(converted);
  } catch (_unused) {
    // Fallback manual usando settings do admin (caso o browser não
    // reconheça o locale ou a moeda).
    const c = storeCurrency();
    const fixed = converted.toFixed(2);
    const _fixed$split = fixed.split('.'),
      _fixed$split2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_fixed$split, 2),
      intPart = _fixed$split2[0],
      decPart = _fixed$split2[1];
    const intWithThou = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, c.thousand);
    const formatted = intWithThou + c.decimal + decPart;
    return c.position === 'after' ? "".concat(formatted, " ").concat(c.symbol) : "".concat(c.symbol, " ").concat(formatted);
  }
}

/**
 * Quebra o preço em símbolo + valor (sem casas quando inteiro), respeitando
 * locale/conversão. Para páginas que estilizam moeda/valor/período separados.
 */
function formatMoneyParts(amount) {
  const n = Number(amount) || 0;
  const target = targetCurrency();
  const converted = n * fxRate(target);
  const loc = locale() || 'pt-BR';
  try {
    const parts = new Intl.NumberFormat(loc, {
      style: 'currency',
      currency: target,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).formatToParts(converted);
    let symbol = '';
    let value = '';
    for (const p of parts) {
      if (p.type === 'currency') symbol += p.value;else if (p.type !== 'literal') value += p.value;
    }
    return {
      symbol,
      value: value.trim()
    };
  } catch (_unused2) {
    const c = storeCurrency();
    return {
      symbol: c.symbol,
      value: String(Math.round(converted * 100) / 100)
    };
  }
}

/** Indica visualmente quando o valor exibido é uma conversão (não o cobrado). */
function isConvertedDisplay() {
  const target = targetCurrency();
  return target !== storeCurrency().code.toUpperCase();
}
flarum.reg.add('ramon-marketplace', 'common/utils/currency', { currency: currency,formatMoney: formatMoney,formatMoneyParts: formatMoneyParts,isConvertedDisplay: isConvertedDisplay, });

/***/ },

/***/ "./src/common/utils/maskSensitive.ts"
/*!*******************************************!*\
  !*** ./src/common/utils/maskSensitive.ts ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   maskSensitive: () => (/* binding */ maskSensitive)
/* harmony export */ });
/**
 * Mascara dados sensíveis no corpo de uma mensagem do chat de suporte antes de
 * exibir: números de cartão (13-19 dígitos, com ou sem espaço/traço), CPF e
 * CNPJ formatados. Mantém e-mail/telefone intactos (frequentes e legítimos no
 * suporte). A mensagem original NÃO é alterada no banco — o mascaramento é só
 * na renderização, para o outro lado não ver o dado por engano.
 */
function maskSensitive(text) {
  if (!text) return text;
  let out = text;

  // CPF: 000.000.000-00
  out = out.replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '•••.•••.•••-••');

  // CNPJ: 00.000.000/0000-00
  out = out.replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '••.•••.•••/••••-••');

  // Cartão / sequências longas de dígitos (13-19), com separadores opcionais.
  // Preserva só os 4 últimos, como um recibo.
  out = out.replace(/\b(?:\d[ -]?){12,18}\d\b/g, m => {
    const digits = m.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return m;
    return '•••• •••• •••• ' + digits.slice(-4);
  });
  return out;
}
flarum.reg.add('ramon-marketplace', 'common/utils/maskSensitive', { maskSensitive: maskSensitive, });

/***/ },

/***/ "./src/common/utils/productUrl.ts"
/*!****************************************!*\
  !*** ./src/common/utils/productUrl.ts ***!
  \****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   productUrl: () => (/* binding */ productUrl)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/app */ "flarum/common/app");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_app__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Resolve a URL canônica da página individual do produto.
 *
 *   1ª preferência: `/extension/{vendor}/{name}` (quando tem package_name)
 *   2ª preferência: `/item/{slug}`               (quando tem slug)
 *   3º recurso:     `/product/{id}`              (legado — redireciona no load)
 */
function productUrl(product) {
  if (product.package_name && product.package_name.includes('/')) {
    const _product$package_name = product.package_name.split('/'),
      _product$package_name2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_product$package_name, 2),
      vendor = _product$package_name2[0],
      name = _product$package_name2[1];
    return flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.extension', {
      vendor,
      name
    });
  }
  if (product.slug) {
    return flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.item', {
      slug: product.slug
    });
  }
  return flarum_common_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.product', {
    id: String(product.id)
  });
}
flarum.reg.add('ramon-marketplace', 'common/utils/productUrl', { productUrl: productUrl, });

/***/ },

/***/ "./src/common/utils/safeHref.ts"
/*!**************************************!*\
  !*** ./src/common/utils/safeHref.ts ***!
  \**************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   safeHref: () => (/* binding */ safeHref)
/* harmony export */ });
/**
 * Defesa contra `javascript:`, `data:`, `vbscript:` em href/src vindos
 * de payloads que poderiam (hoje ou no futuro) carregar URLs externas.
 *
 * Allowlist estrita: http(s) apenas. Qualquer scheme fora dessa lista
 * vira `#` (link inerte). URL inválida também cai pro mesmo placeholder.
 *
 * Compartilhado por componentes que renderizam metadata pré-fetched
 * (embed cards, modal de detalhe). Onde estiver duplicado localmente,
 * preferir esta versão.
 */
function safeHref(url) {
  if (!url) return '#';
  try {
    const u = new URL(url, location.origin);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '#';
    return u.href;
  } catch (_unused) {
    return '#';
  }
}
flarum.reg.add('ramon-marketplace', 'common/utils/safeHref', { safeHref: safeHref, });

/***/ },

/***/ "./src/common/verified/getBadgeSvg.ts"
/*!********************************************!*\
  !*** ./src/common/verified/getBadgeSvg.ts ***!
  \********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ getBadgeSvg),
/* harmony export */   getBadgeSize: () => (/* binding */ getBadgeSize),
/* harmony export */   resolveAssetUrl: () => (/* binding */ resolveAssetUrl),
/* harmony export */   sanitizeSvg: () => (/* binding */ sanitizeSvg)
/* harmony export */ });
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/common/app */ "flarum/common/app");
/* harmony import */ var flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_common_app__WEBPACK_IMPORTED_MODULE_0__);
/**
 * Cópia fiel de ramon/verified `common/utils/getBadgeSvg.ts`. Resolve o SVG do
 * badge (tier customizado -> SVG global inline -> SVG global por URL -> default
 * estilo selo) e o tamanho, lendo a MESMA config da extensão verified. O fill é
 * reescrito para currentColor para herdar a cor do tier via CSS.
 */


const SEAL_PATH = 'M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816z';
const CHECK_PATH = 'M9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z';
const DEFAULT_VERIFIED_SVG = "<svg viewBox=\"0 0 22 22\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\">" + "<path d=\"".concat(SEAL_PATH, "\" fill=\"currentColor\"></path>") + "<path d=\"".concat(CHECK_PATH, "\" fill=\"#fff\"></path>") + "</svg>";
let cachedCustomSvg = null;
let cachedFromAttribute = null;
const TIER_BADGE_CACHE_LIMIT = 32;
const tierBadgeCache = new Map();
function rememberTierBadge(raw, clean) {
  if (tierBadgeCache.has(raw)) {
    tierBadgeCache.delete(raw);
  } else if (tierBadgeCache.size >= TIER_BADGE_CACHE_LIMIT) {
    const oldest = tierBadgeCache.keys().next().value;
    if (oldest !== undefined) tierBadgeCache.delete(oldest);
  }
  tierBadgeCache.set(raw, clean);
}
let cachedFetchedSvg = null;
let cachedFetchedFromUrl = null;
let inflightFetchUrl = null;
const SESSION_STORAGE_KEY = 'ramon-verified.badge-svg-cache.v1';
function normalisePath(path) {
  return String(path).replace(/\\/g, '/').replace(/\/+/g, '/').split('/').filter((seg, i) => {
    if (seg === '.' || seg === '') return i === 0;
    if (seg === '..') return false;
    return true;
  }).join('/');
}
function resolveAssetUrl(assetPath) {
  if (!assetPath) return null;
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  if (/^[a-z][a-z0-9+.-]*:/i.test(assetPath)) return null;
  const base = flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute('assetsBaseUrl') || (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute('baseUrl') || '') + '/assets';
  return base.replace(/\/+$/, '') + '/' + normalisePath(assetPath);
}
function stripUntilStable(input, patterns) {
  let previous;
  let current = input;
  do {
    previous = current;
    for (const pattern of patterns) {
      current = current.replace(pattern, '');
    }
  } while (current !== previous);
  return current;
}

/**
 * Sanitiza o SVG antes de renderizar como HTML confiável (defesa em
 * profundidade — espelha o backend da extensão verified): rejeita
 * script/handlers/javascript:, remove DOCTYPE/ENTITY/comentários e filtra por
 * allowlist de tags via DOMParser.
 */
function sanitizeSvg(raw) {
  if (typeof raw !== 'string') return null;
  let trimmed = raw.trim();
  if (!trimmed) return null;
  trimmed = stripUntilStable(trimmed, [/<!DOCTYPE\b[^>\[]*(?:\[[\s\S]*?\])?\s*>/gi, /<!ENTITY\b[\s\S]*?>/gi, /<!--[\s\S]*?-->/g]).replace(/^<\?xml\b[^?]*\?>/i, '').trim();
  if (!trimmed) return null;
  if (!/^<svg[\s>]/i.test(trimmed)) return null;
  if (/<\s*script\b/i.test(trimmed)) return null;
  if (/\son\w+\s*=/i.test(trimmed)) return null;
  if (/javascript:/i.test(trimmed)) return null;
  if (typeof DOMParser === 'undefined') return trimmed;
  try {
    const doc = new DOMParser().parseFromString(trimmed, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.nodeName.toLowerCase() !== 'svg') return null;
    if (root.getElementsByTagName('parsererror').length > 0) return null;
    const ALLOWED = new Set(['svg', 'path', 'g', 'circle', 'rect', 'polygon', 'polyline', 'line', 'ellipse', 'defs', 'lineargradient', 'radialgradient', 'stop', 'use', 'title', 'desc', 'symbol']);
    const walker = doc.createTreeWalker(root, 1);
    const toRemove = [];
    let node = walker.currentNode;
    while (node) {
      const name = node.nodeName.toLowerCase();
      if (!ALLOWED.has(name)) {
        toRemove.push(node);
      } else {
        const el = node;
        for (const attr of Array.from(el.attributes)) {
          const an = attr.name.toLowerCase();
          if (an.startsWith('on')) {
            el.removeAttribute(attr.name);
          } else if (an === 'href' || an === 'xlink:href') {
            if (/javascript:/i.test(attr.value) || /^(https?:)?\/\//i.test(attr.value)) {
              el.removeAttribute(attr.name);
            }
          }
        }
        rewriteFillToCurrentColor(el);
      }
      node = walker.nextNode();
    }
    for (const n of toRemove) n.parentNode && n.parentNode.removeChild(n);
    return new XMLSerializer().serializeToString(root);
  } catch (_unused) {
    return null;
  }
}
function rewriteFillToCurrentColor(el) {
  if (el.hasAttribute('fill')) {
    const v = (el.getAttribute('fill') || '').trim().toLowerCase();
    const skip = v === '' || v === 'none' || v === 'transparent' || v === 'white' || v === '#fff' || v === '#ffffff' || /^rgba?\(\s*255\s*,\s*255\s*,\s*255(\s*,\s*[0-9.]+)?\s*\)$/.test(v);
    if (!skip) el.setAttribute('fill', 'currentColor');
  }
  if (el.hasAttribute('style')) {
    const cleaned = (el.getAttribute('style') || '').replace(/\s*fill\s*:\s*[^;]+;?/gi, '').replace(/[;\s]+$/, '').trim();
    if (cleaned === '') el.removeAttribute('style');else el.setAttribute('style', cleaned);
  }
}
function readSetting(forumAttr, adminKey) {
  try {
    if (typeof (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default()) !== 'undefined') {
      if ((flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum) && typeof (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum).attribute === 'function') {
        const v = flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute(forumAttr);
        if (v !== undefined && v !== null) return v;
      }
      const data = (flarum_common_app__WEBPACK_IMPORTED_MODULE_0___default().data);
      if (data && data.settings && adminKey in data.settings) {
        return data.settings[adminKey];
      }
    }
  } catch (_unused2) {
    /* ignore */
  }
  return undefined;
}
function loadSessionCache() {
  if (cachedFetchedSvg !== null || cachedFetchedFromUrl !== null) return;
  try {
    if (typeof sessionStorage === 'undefined') return;
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.url === 'string' && typeof parsed.svg === 'string') {
      cachedFetchedFromUrl = parsed.url;
      cachedFetchedSvg = parsed.svg;
    }
  } catch (_unused3) {
    /* ignore */
  }
}
function saveSessionCache(url, svg) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
      url,
      svg
    }));
  } catch (_unused4) {
    /* ignore */
  }
}
function fetchCustomSvg(url) {
  if (cachedFetchedFromUrl === url && cachedFetchedSvg !== null) return;
  if (inflightFetchUrl === url) return;
  inflightFetchUrl = url;
  let parsed;
  try {
    parsed = new URL(url, location.origin);
  } catch (_unused5) {
    inflightFetchUrl = null;
    return;
  }
  if (parsed.origin !== location.origin) {
    inflightFetchUrl = null;
    return;
  }
  fetch(parsed.href, {
    credentials: 'same-origin'
  }).then(response => {
    if (!response.ok) return null;
    const contentLength = response.headers.get('Content-Length');
    if (contentLength && parseInt(contentLength, 10) > 256 * 1024) return null;
    return response.text();
  }).then(raw => {
    inflightFetchUrl = null;
    if (raw === null) return;
    if (raw.length > 256 * 1024) return;
    const clean = sanitizeSvg(raw);
    if (!clean) return;
    cachedFetchedSvg = clean;
    cachedFetchedFromUrl = url;
    saveSessionCache(url, clean);
    try {
      if (typeof m !== 'undefined' && typeof m.redraw === 'function') {
        m.redraw();
      }
    } catch (_unused6) {
      /* ignore */
    }
  }).catch(() => {
    inflightFetchUrl = null;
  });
}
function getTierBadgeSvg(tier) {
  if (!tier || !tier.badgeEnabled) return null;
  const raw = tier.badgeSvg;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (tierBadgeCache.has(raw)) {
    var _tierBadgeCache$get;
    const hit = (_tierBadgeCache$get = tierBadgeCache.get(raw)) != null ? _tierBadgeCache$get : null;
    rememberTierBadge(raw, hit);
    return hit;
  }
  const clean = sanitizeSvg(raw);
  rememberTierBadge(raw, clean);
  return clean;
}
function getBadgeSvg(tier) {
  const tierSvg = getTierBadgeSvg(tier);
  if (tierSvg) return tierSvg;
  try {
    const raw = readSetting('ramonVerifiedBadgeSvgContent', 'ramon-verified.badge_svg_content');
    if (typeof raw === 'string' && raw.trim()) {
      if (cachedFromAttribute !== raw) {
        cachedCustomSvg = sanitizeSvg(raw);
        cachedFromAttribute = raw;
      }
      if (cachedCustomSvg) return cachedCustomSvg;
    } else if (cachedFromAttribute !== null) {
      cachedCustomSvg = null;
      cachedFromAttribute = null;
    }
    const pathRaw = readSetting('ramonVerifiedBadgeSvgPath', 'ramon-verified.badge_svg_path');
    if (typeof pathRaw === 'string' && pathRaw.trim()) {
      const url = resolveAssetUrl(pathRaw);
      if (url) {
        loadSessionCache();
        if (cachedFetchedFromUrl === url && cachedFetchedSvg) {
          return cachedFetchedSvg;
        }
        fetchCustomSvg(url);
      }
    }
  } catch (_unused7) {
    /* ignore */
  }
  return DEFAULT_VERIFIED_SVG;
}
function getBadgeSize() {
  try {
    const raw = readSetting('ramonVerifiedBadgeSize', 'ramon-verified.badge_size');
    const num = parseFloat(raw);
    if (Number.isFinite(num) && num > 0) {
      const clamped = Math.max(0.6, Math.min(num, 3));
      return clamped.toFixed(2) + 'em';
    }
  } catch (_unused8) {
    /* ignore */
  }
  return '1.2em';
}
flarum.reg.add('ramon-marketplace', 'common/verified/getBadgeSvg', getBadgeSvg);

/***/ },

/***/ "./src/forum/components/AbandonedCartNotification.tsx"
/*!************************************************************!*\
  !*** ./src/forum/components/AbandonedCartNotification.tsx ***!
  \************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ AbandonedCartNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Lembrete "você deixou itens no carrinho". Subject = destinatário (User); a
 * quantidade de itens vem de content() (data). Leva ao carrinho.
 */
class AbandonedCartNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-cart-arrow-down';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.cart');
  }
  content() {
    var _ref, _data$item_count;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.abandoned_cart', {
      count: (_data$item_count = data.item_count) != null ? _data$item_count : 0
    });
  }
  excerpt() {
    return '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/AbandonedCartNotification', AbandonedCartNotification);

/***/ },

/***/ "./src/forum/components/BundlePage.tsx"
/*!*********************************************!*\
  !*** ./src/forum/components/BundlePage.tsx ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ BundlePage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_cartAddFeedback__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/cartAddFeedback */ "./src/common/utils/cartAddFeedback.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");












class BundlePage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "bundle", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "adding", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "addedRecently", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "addedTimer", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpBundle-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.bundle.loading_title')) || 'Pacote');
    this.load();
  }
  onremove(vnode) {
    super.onremove(vnode);
    if (this.addedTimer) clearTimeout(this.addedTimer);
  }
  async load() {
    this.loading = true;
    m.redraw();
    const slug = m.route.param('slug');
    try {
      var _this$bundle;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', "/marketplace/bundles/".concat(encodeURIComponent(slug)));
      this.bundle = r.data;
      if ((_this$bundle = this.bundle) != null && _this$bundle.name) flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(this.bundle.name);
    } catch (_unused) {
      this.bundle = null;
    }
    this.loading = false;
    m.redraw();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.bundle.' + k, vars);
  }
  async addToCart() {
    if (!this.bundle || this.adding) return;
    this.adding = true;
    if (this.addedTimer) clearTimeout(this.addedTimer);
    try {
      await _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.addBundle(this.bundle.id, 1);
      // Cart-icon bump no header (botão já tem feedback via addedRecently).
      _common_utils_cartAddFeedback__WEBPACK_IMPORTED_MODULE_8__.cartAddFeedback.success(null);
      this.addedRecently = true;
      this.addedTimer = setTimeout(() => {
        this.addedRecently = false;
        m.redraw();
      }, 1400);
    } catch (e) {
      var _e$response;
      // Backend manda código + nome do produto culpado em alguns erros
      // (ex: "bundle_physical_disabled:Teste produto"). Quebra no `:`
      // pra mostrar mensagem clara em vez de "erro genérico".
      const raw = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || '';
      const _raw$split = raw.split(':'),
        _raw$split2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_raw$split, 2),
        code = _raw$split2[0],
        productName = _raw$split2[1];
      const msg = this.t('error_' + (code || 'generic'), {
        product: productName || ''
      }) || this.t('add_error') || 'Erro ao adicionar pacote';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, msg);
    } finally {
      this.adding = false;
      m.redraw();
    }
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  iconFor(p) {
    if (p.type === 'service') return 'fas fa-concierge-bell';
    if (p.package_name) return 'fab fa-php';
    if (p.type === 'digital') return 'fas fa-cloud-download-alt';
    return 'fas fa-box';
  }
  view() {
    if (this.loading) {
      return m("div", {
        className: "MpBundle"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_11__.MpNavHelper)(), m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_4__["default"], {
        variant: "detail"
      }));
    }
    if (!this.bundle) {
      return m("div", {
        className: "MpBundle"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_11__.MpNavHelper)(), m("div", {
        className: "MpBundle-notFound"
      }, m("i", {
        className: "fas fa-exclamation-circle"
      }), m("p", null, this.t('not_found') || 'Pacote não encontrado'), m("a", {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'),
        config: m.route.link,
        className: "MpBtn MpBtn--primary"
      }, m("i", {
        className: "fas fa-store"
      }), " ", this.t('go_shop') || 'Ir à loja')));
    }
    const b = this.bundle;
    const savings = b.products_total - b.price;
    const pct = b.products_total > 0 ? Math.round(savings / b.products_total * 100) : 0;
    const color = this.colorFor(b.name);
    return m("div", {
      className: "MpBundle"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_11__.MpNavHelper)(), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBundle-back"
    }, m("i", {
      className: "fas fa-chevron-left"
    }), " ", this.t('back_to_store') || 'Voltar à loja'), m("header", {
      className: "MpBundle-hero"
    }, m("div", {
      className: "MpBundle-heroIcon",
      style: {
        '--mp-icon-bg': color + '22',
        '--mp-icon-fg': color
      }
    }, b.image ? m("img", {
      src: "/assets/marketplace/".concat(b.image),
      alt: b.name
    }) : m("i", {
      className: "fas fa-boxes"
    })), m("div", {
      className: "MpBundle-heroBody"
    }, m("div", {
      className: "MpBundle-heroChips"
    }, m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-boxes"
    }), " ", this.t('chip') || 'Pacote'), savings > 0 && m("span", {
      className: "MpChip MpChip--save"
    }, m("i", {
      className: "fas fa-tag"
    }), " \u2212", pct, "% ", this.t('off') || 'OFF'), m("span", {
      className: "MpChip"
    }, m("i", {
      className: "fas fa-cubes"
    }), " ", b.products.length, " ", this.t('items') || 'produtos')), m("h1", {
      className: "MpBundle-heroTitle"
    }, b.name), b.description && m("p", {
      className: "MpBundle-heroDesc"
    }, b.description), m("div", {
      className: "MpBundle-heroPrice"
    }, savings > 0 && m("span", {
      className: "MpBundle-heroPrice-list"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(b.products_total)), m("strong", {
      className: "MpBundle-heroPrice-final"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(b.price)), savings > 0 && m("span", {
      className: "MpBundle-heroPrice-save"
    }, this.t('save', {
      amount: (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(savings)
    }) || "Economize ".concat((0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(savings)))), m("button", {
      type: "button",
      className: 'MpBtn ' + (this.addedRecently ? 'MpBtn--success MpProduct-buyBtn--added' : 'MpBtn--primary') + ' MpBundle-buyBtn',
      disabled: this.adding || this.addedRecently,
      onclick: () => this.addToCart()
    }, this.addedRecently ? m('[', null, m("i", {
      className: "fas fa-check"
    }), " ", this.t('added') || 'Adicionado ao carrinho') : m('[', null, m("i", {
      className: "fas fa-shopping-cart"
    }), " ", this.t('buy') || 'Comprar pacote')))), m("section", {
      className: "MpBundle-info"
    }, m("i", {
      className: "fas fa-info-circle"
    }), m("div", null, m("strong", null, this.t('info_title') || 'O que você recebe'), m("p", null, this.t('info_body') || 'Compra única - sem renovação automática. Você recebe acesso individual a cada produto: chave de licença Composer, download de arquivo digital ou acesso a serviço, conforme o tipo. Cada item aparece separadamente em "Pedidos", "Downloads" e "Pacotes Composer".'))), m("section", {
      className: "MpBundle-section"
    }, m("h2", {
      className: "MpBundle-sectionTitle"
    }, m("i", {
      className: "fas fa-list"
    }), " ", this.t('whats_inside') || 'O que está incluso'), m("div", {
      className: "MpBundle-productGrid"
    }, b.products.map(p => this.renderProductCard(p)))));
  }
  renderProductCard(p) {
    var _p$category$name, _p$category;
    const color = this.colorFor(p.name);
    return m("a", {
      href: (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_10__.productUrl)(p),
      config: m.route.link,
      className: "MpShop-card MpBundle-productCard",
      key: p.id
    }, m("div", {
      className: "MpShop-cardHead"
    }, m("div", {
      className: "MpShop-cardIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: this.iconFor(p)
    })), m("div", {
      className: "MpShop-cardMain"
    }, m("h3", {
      className: "MpShop-cardTitle"
    }, p.name), m("div", {
      className: "MpShop-cardChips"
    }, p.package_name && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fab fa-php"
    }), " Composer"), p.type === 'service' && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-concierge-bell"
    }), " ", this.t('service') || 'Serviço'), p.quantity > 1 && m("span", {
      className: "MpChip"
    }, "\xD7", p.quantity))), m("div", {
      className: "MpShop-priceBtn"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(p.price))), m("p", {
      className: "MpShop-cardDesc"
    }, p.description || this.t('no_description') || 'Sem descrição.'), m("div", {
      className: "MpShop-cardFoot"
    }, m("span", {
      className: "MpShop-cardCategory"
    }, (_p$category$name = (_p$category = p.category) == null ? void 0 : _p$category.name) != null ? _p$category$name : ''), m("span", {
      className: "MpShop-cardDetails"
    }, this.t('view_details') || 'Ver detalhes', " ", m("i", {
      className: "fas fa-chevron-right"
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/BundlePage', BundlePage);

/***/ },

/***/ "./src/forum/components/CartDropdown.tsx"
/*!***********************************************!*\
  !*** ./src/forum/components/CartDropdown.tsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CartDropdown)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var flarum_common_components_Dropdown__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Dropdown */ "flarum/common/components/Dropdown");
/* harmony import */ var flarum_common_components_Dropdown__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Dropdown__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_Icon__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Icon */ "flarum/common/components/Icon");
/* harmony import */ var flarum_common_components_Icon__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Icon__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_common_utils_classList__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/classList */ "flarum/common/utils/classList");
/* harmony import */ var flarum_common_utils_classList__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_classList__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");










class CartDropdown extends (flarum_common_components_Dropdown__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "unsub", void 0);
  }
  static initAttrs(attrs) {
    attrs.className = flarum_common_utils_classList__WEBPACK_IMPORTED_MODULE_5___default()('CartDropdown HeaderDropdown', attrs.className);
    attrs.buttonClassName || (attrs.buttonClassName = 'Button Button--flat');
    attrs.menuClassName || (attrs.menuClassName = 'Dropdown-menu--right MarketplaceCartDropdown-menu');
    attrs.icon || (attrs.icon = 'fas fa-shopping-cart');
    attrs.label || (attrs.label = flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.cart.tooltip')));
    attrs.accessibleToggleLabel || (attrs.accessibleToggleLabel = flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.cart.tooltip')));
    super.initAttrs(attrs);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.unsub = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.subscribe(() => m.redraw());
  }
  onremove(vnode) {
    var _this$unsub;
    super.onremove(vnode);
    (_this$unsub = this.unsub) == null || _this$unsub.call(this);
  }
  getButton(children) {
    const vdom = super.getButton(children);
    vdom.attrs.title = this.attrs.label;
    vdom.attrs.onclick = this.onclick.bind(this);
    const unread = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.getUnread();
    vdom.attrs.className = flarum_common_utils_classList__WEBPACK_IMPORTED_MODULE_5___default()(vdom.attrs.className, unread > 0 && 'new');
    return vdom;
  }
  getButtonContent() {
    const count = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.get().totals.count || 0;
    // Sem `key` de propósito: o Dropdown.getButton() do core mescla este conteúdo
    // com nós próprios (caret etc.) SEM key no mesmo fragment. Adicionar key
    // aqui mistura keyed/unkeyed e faz o Mithril lançar "vnodes must either all
    // have keys or none have keys". Por isso a regra jsx-key é desligada neste
    // bloco — são irmãos estáticos, não uma lista dinâmica.
    /* eslint-disable react/jsx-key */
    return [m((flarum_common_components_Icon__WEBPACK_IMPORTED_MODULE_4___default()), {
      name: this.attrs.icon,
      className: "Button-icon"
    }), count > 0 && m("span", {
      className: "Bubble HeaderDropdownBubble",
      "data-digits": String(count).length
    }, count), m("span", {
      className: "Button-label"
    }, m("span", {
      className: "Button-labelText"
    }, this.attrs.label))];
    /* eslint-enable react/jsx-key */
  }
  getMenu() {
    return m("div", {
      className: flarum_common_utils_classList__WEBPACK_IMPORTED_MODULE_5___default()('Dropdown-menu', this.attrs.menuClassName)
    }, this.showing && this.getContent());
  }
  onclick() {
    var _app$drawer, _app$drawer$isOpen;
    if ((_app$drawer = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().drawer)) != null && (_app$drawer$isOpen = _app$drawer.isOpen) != null && _app$drawer$isOpen.call(_app$drawer)) {
      m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.cart'));
    } else {
      _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.markSeen();
      // Refresh do dropdown — falha aqui só mantém estado anterior, sem
      // travar UI. Loga mesmo assim (era erro fantasma antes).
      _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.load().catch(e => console.warn('[marketplace cart dropdown refresh]', e));
    }
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.' + k, vars);
  }
  async confirmClear() {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__.confirmAsync)({
      title: this.t('cart.confirm_clear_title') || 'Esvaziar carrinho',
      message: this.t('cart.confirm_clear'),
      confirmLabel: this.t('cart.confirm_clear_action') || 'Esvaziar',
      danger: true
    });
    if (!ok) return;
    try {
      await _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.clear();
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('cart.cleared'));
    } catch (_unused) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('cart.clear_error'));
    }
  }
  getContent() {
    const state = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.get();
    const items = state.items,
      totals = state.totals;
    return m("div", {
      className: "MarketplaceCartDropdown"
    }, m("header", {
      className: "MarketplaceCartDropdown-head"
    }, m("strong", null, this.t('cart.title')), m("div", {
      className: "MarketplaceCartDropdown-headMeta"
    }, m("span", null, totals.count, " ", totals.count === 1 ? this.t('cart.item_one') : this.t('cart.item_many')), items.length > 0 && m("button", {
      type: "button",
      className: "MarketplaceCartDropdown-clear",
      title: this.t('cart.clear'),
      onclick: e => {
        e.stopPropagation();
        e.preventDefault();
        this.confirmClear();
      }
    }, m("i", {
      className: "fas fa-trash-alt"
    })))), items.length === 0 ? m("div", {
      className: "MarketplaceCartDropdown-empty"
    }, m("i", {
      className: "fas fa-shopping-cart"
    }), m("p", null, this.t('cart.empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "Button Button--primary Button--block"
    }, this.t('cart.go_shop'))) : m('[', null, m("ul", {
      className: "MarketplaceCartDropdown-items"
    }, items.map(it => {
      var _it$product, _it$product2, _it$product$name, _it$product3, _it$product4, _it$product$price, _it$product5, _it$product6, _it$product$price2, _it$product7, _it$product8, _it$product9;
      return m("li", {
        key: it.id
      }, m("div", {
        className: "thumb"
      }, (_it$product = it.product) != null && _it$product.image ? m("img", {
        src: "/assets/marketplace/".concat(it.product.image),
        alt: "",
        loading: "lazy"
      }) : m("i", {
        className: "fas ".concat(((_it$product2 = it.product) == null ? void 0 : _it$product2.type) === 'digital' ? 'fa-cloud-download-alt' : 'fa-box')
      })), m("div", {
        className: "info"
      }, m("a", {
        className: "name",
        href: it.product ? (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_9__.productUrl)(it.product) : '',
        config: it.product ? m.route.link : null
      }, (_it$product$name = (_it$product3 = it.product) == null ? void 0 : _it$product3.name) != null ? _it$product$name : ''), m("span", {
        className: "qty"
      }, (_it$product4 = it.product) != null && _it$product4.is_open_source ? m('[', null, "\xD7 ", it.quantity) : m('[', null, it.quantity, " \xD7 ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)((_it$product$price = (_it$product5 = it.product) == null ? void 0 : _it$product5.price) != null ? _it$product$price : 0)))), m("strong", {
        className: "price"
      }, (_it$product6 = it.product) != null && _it$product6.is_open_source ? m("span", {
        style: {
          color: 'var(--mp-success)'
        }
      }, this.t('shop.free')) : m('[', null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(((_it$product$price2 = (_it$product7 = it.product) == null ? void 0 : _it$product7.price) != null ? _it$product$price2 : 0) * it.quantity), (((_it$product8 = it.product) == null ? void 0 : _it$product8.billing_cycle) === 'monthly' || ((_it$product9 = it.product) == null ? void 0 : _it$product9.billing_cycle) === 'yearly') && m("small", {
        style: {
          display: 'block',
          fontSize: 10,
          color: 'var(--mp-muted)',
          fontWeight: 500
        }
      }, "/", (it.selected_cycle || it.product.billing_cycle) === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short')))), m("button", {
        type: "button",
        className: "remove",
        title: this.t('cart.remove'),
        onclick: e => {
          e.stopPropagation();
          e.preventDefault();
          _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.remove(it.id);
        }
      }, m("i", {
        className: "fas fa-times"
      })));
    })), m("footer", {
      className: "MarketplaceCartDropdown-footer"
    }, m("div", {
      className: "totals"
    }, m("span", null, this.t('cart.subtotal')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(totals.subtotal))), m("div", {
      className: "actions"
    }, m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.cart'),
      config: m.route.link,
      className: "Button Button--block"
    }, this.t('cart.view')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.checkout'),
      config: m.route.link,
      className: "Button Button--primary Button--block"
    }, m("i", {
      className: "fas fa-lock"
    }), " ", this.t('cart.checkout'))))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CartDropdown', CartDropdown);

/***/ },

/***/ "./src/forum/components/CartPage.tsx"
/*!*******************************************!*\
  !*** ./src/forum/components/CartPage.tsx ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CartPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");










class CartPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "unsub", void 0);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCart-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.cart.title')));
    this.unsub = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.subscribe(() => m.redraw());
    _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.load();
  }
  onremove(vnode) {
    var _this$unsub;
    super.onremove(vnode);
    (_this$unsub = this.unsub) == null || _this$unsub.call(this);
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.' + k, vars);
  }
  async confirmClear() {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__.confirmAsync)({
      title: this.t('cart.confirm_clear_title') || 'Esvaziar carrinho',
      message: this.t('cart.confirm_clear'),
      confirmLabel: this.t('cart.confirm_clear_action') || 'Esvaziar',
      danger: true
    });
    if (!ok) return;
    try {
      await _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.clear();
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('cart.cleared'));
    } catch (_unused) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('cart.clear_error'));
    }
  }

  /**
   * Wrap genérico para handlers de quantidade/remoção. cartStore.update/remove
   * podem rejeitar (rede, 409, conflito de estado). Sem catch aqui o erro
   * vira `unhandledrejection` e a UI fica dessincronizada com o servidor.
   */
  async handleCartOp(op) {
    try {
      await op();
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'cart_op_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('cart.update_error_' + code, {
        fallback: this.t('cart.clear_error')
      }));
      // cartStore já restaurou o estado em caso de falha — só precisa redraw
      m.redraw();
    }
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  view() {
    const state = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.get();
    const itemCount = state.items.reduce((s, it) => s + it.quantity, 0);
    return m("div", {
      className: "MpCart"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("header", {
      className: "MpCart-header"
    }, m("div", {
      className: "MpCart-headerTitle"
    }, m("h1", null, this.t('cart.title')), m("span", {
      className: "MpCart-count"
    }, state.items.length === 0 ? this.t('cart.empty_hint') : this.t('cart.items_count', {
      count: itemCount
    })))), m("section", {
      className: "MpCart-section"
    }, state.items.length > 0 && m("div", {
      className: "MpCart-toolbar"
    }, m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpCart-continueLink"
    }, m("i", {
      className: "fas fa-arrow-left"
    }), " ", this.t('cart.continue') || 'Continuar comprando'), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpCart-clearBtn",
      onclick: () => this.confirmClear()
    }, m("i", {
      className: "fas fa-trash-alt"
    }), " ", this.t('cart.clear'))), state.loading ? m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_6__["default"], {
      variant: "list"
    }) : state.items.length === 0 ? m("div", {
      className: "MpCart-empty"
    }, m("i", {
      className: "fas fa-shopping-cart"
    }), m("p", null, this.t('cart.empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('cart.go_shop'))) : m("div", {
      className: "MpCart-grid"
    }, m("main", {
      className: "MpCart-main"
    }, m("div", {
      className: "MpCart-items"
    }, state.items.map(it => this.renderItem(it)))), m("aside", {
      className: "MpCart-side"
    }, m("div", {
      className: "MpCart-summary"
    }, m("h3", null, this.t('checkout.summary')), m("div", {
      className: "MpCart-summary-row"
    }, m("span", null, this.t('cart.subtotal')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(state.totals.subtotal))), state.totals.shipping > 0 && m("div", {
      className: "MpCart-summary-row"
    }, m("span", null, this.t('cart.shipping')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(state.totals.shipping))), m("div", {
      className: "MpCart-summary-row MpCart-summary-row--total"
    }, m("span", null, this.t('cart.total')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(state.totals.total))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.checkout'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary MpCart-checkoutBtn"
    }, m("i", {
      className: "fas fa-lock"
    }), " ", this.t('cart.checkout')))))));
  }
  renderItem(it) {
    var _p$stock, _pool_available;
    // Bundle item: linha única representando o pacote inteiro.
    if (it.bundle) {
      const b = it.bundle;
      const color = this.colorFor(b.name || 'x');
      return m("div", {
        className: "MpCart-item MpCart-item--bundle",
        key: it.id
      }, m("div", {
        className: "MpCart-item-icon",
        style: {
          '--mp-icon-bg': color + '1f',
          '--mp-icon-fg': color
        }
      }, b.image ? m("img", {
        src: "/assets/marketplace/".concat(b.image),
        alt: "",
        loading: "lazy"
      }) : m("i", {
        className: "fas fa-boxes"
      })), m("div", {
        className: "MpCart-item-body"
      }, m("div", {
        className: "MpCart-item-name"
      }, m("i", {
        className: "fas fa-boxes"
      }), " ", b.name), m("div", {
        className: "MpCart-item-chips"
      }, m("span", {
        className: "MpChip MpChip--ot"
      }, m("i", {
        className: "fas fa-boxes"
      }), " ", this.t('cart.bundle') || 'Pacote'), b.products.slice(0, 3).map(p => m("span", {
        key: p.id,
        className: "MpChip"
      }, m("i", {
        className: p.package_name ? 'fab fa-php' : 'fas fa-cube'
      }), " ", p.name)), b.products.length > 3 && m("span", {
        className: "MpChip"
      }, "+", b.products.length - 3))), m("div", {
        className: "MpCart-item-qty"
      }, m("span", {
        style: "padding: 0 14px; font-weight: 800;"
      }, "\xD7", it.quantity)), m("div", {
        className: "MpCart-item-total"
      }, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(b.price * it.quantity))), m("button", {
        type: "button",
        className: "MpCart-item-remove",
        title: this.t('cart.remove'),
        onclick: () => this.handleCartOp(() => _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.remove(it.id))
      }, m("i", {
        className: "fas fa-trash"
      })));
    }
    const p = it.product;
    if (!p) return null;
    // Cap por tipo: físico = stock, pool = assets disponíveis, demais = 999
    const max = p.type === 'physical' ? (_p$stock = p.stock) != null ? _p$stock : 1 : p.unique_per_buyer ? Math.max(1, Number((_pool_available = p.pool_available) != null ? _pool_available : 0)) : 999;
    const color = this.colorFor(p.name || 'x');
    const isService = p.type === 'service';
    const isComposer = !!p.package_name;
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    // Em produtos com dual-billing o cliente escolhe o ciclo no momento do
    // add-to-cart, salvo em CartItem.selected_cycle. Aqui usamos esse valor
    // como "ciclo efetivo" — sem ele, cai no billing_cycle padrão do produto.
    const effectiveCycle = it.selected_cycle || p.billing_cycle;
    return m("div", {
      className: "MpCart-item",
      key: it.id
    }, m("a", {
      href: (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_9__.productUrl)(p),
      config: m.route.link,
      className: "MpCart-item-icon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: isService ? 'fas fa-concierge-bell' : isComposer ? 'fab fa-php' : p.type === 'digital' ? 'fas fa-cloud-download-alt' : 'fas fa-box'
    })), m("div", {
      className: "MpCart-item-body"
    }, m("a", {
      href: (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_9__.productUrl)(p),
      config: m.route.link,
      className: "MpCart-item-name"
    }, p.name), m("div", {
      className: "MpCart-item-chips"
    }, isComposer && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fab fa-php"
    }), " Composer"), isService && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-concierge-bell"
    }), " ", this.t('shop.service') || 'Serviço'), effectiveCycle === 'monthly' && m("span", {
      className: "MpChip MpChip--sub"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('checkout.cycle_monthly') || 'Mensal'), effectiveCycle === 'yearly' && m("span", {
      className: "MpChip MpChip--sub"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('checkout.cycle_yearly') || 'Anual'), p.is_open_source && m("span", {
      className: "MpChip"
    }, m("i", {
      className: "fas fa-code"
    }), " ", this.t('shop.open_source') || 'Open source')), !p.is_open_source && m("div", {
      className: "MpCart-item-unitPrice"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(p.price), " ", this.t('cart.each') || 'cada')), m("div", {
      className: "MpCart-item-qty"
    }, m("button", {
      type: "button",
      disabled: it.quantity <= 1,
      onclick: () => this.handleCartOp(() => _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.update(it.id, Math.max(1, it.quantity - 1)))
    }, m("i", {
      className: "fas fa-minus"
    })), m("input", {
      type: "number",
      min: "1",
      max: max,
      value: it.quantity,
      onchange: e => {
        const q = Math.max(1, Math.min(max, Number(e.target.value) || 1));
        this.handleCartOp(() => _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.update(it.id, q));
      }
    }), m("button", {
      type: "button",
      disabled: it.quantity >= max,
      onclick: () => this.handleCartOp(() => _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.update(it.id, Math.min(max, it.quantity + 1)))
    }, m("i", {
      className: "fas fa-plus"
    }))), m("div", {
      className: "MpCart-item-total"
    }, p.is_open_source ? m("span", {
      className: "MpCart-item-total-free"
    }, this.t('shop.free') || 'Grátis') : m('[', null, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(p.price * it.quantity)), isRecurring && m("small", null, "/", effectiveCycle === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short')))), m("button", {
      type: "button",
      className: "MpCart-item-remove",
      title: this.t('cart.remove'),
      onclick: () => this.handleCartOp(() => _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_7__.cartStore.remove(it.id))
    }, m("i", {
      className: "fas fa-trash"
    })));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CartPage', CartPage);

/***/ },

/***/ "./src/forum/components/CheckoutPage.tsx"
/*!***********************************************!*\
  !*** ./src/forum/components/CheckoutPage.tsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CheckoutPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");












class CheckoutPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "unsub", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "submitting", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "billing", {
      full_name: '',
      email: '',
      phone: '',
      address1: '',
      address2: '',
      city: '',
      postcode: '',
      country: ''
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "notes", '');
    // Cupom
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "couponInput", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "couponApplied", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "couponError", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "couponLoading", false);
    // Gift card
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "giftInput", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "giftApplied", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "giftError", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "giftLoading", false);
    // Activation fields preenchidos pelo cliente no checkout
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actFieldsByProduct", []);
    // [{ product_id, product_name, fields: [...] }]
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actFieldsLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actFieldsLoadedKey", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actValueMap", {});
    // field_id → value
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actManualOpen", null);
  }
  async applyCoupon() {
    const code = this.couponInput.trim();
    if (!code || this.couponLoading) return;
    this.couponLoading = true;
    this.couponError = '';
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/coupons/validate', {
        code
      });
      this.couponApplied = {
        code: r.data.code,
        discount_amount: Number(r.data.discount_amount) || 0
      };
      this.couponError = '';
    } catch (e) {
      var _e$response$error, _e$response;
      const err = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'error';
      this.couponApplied = null;
      this.couponError = this.t('coupon.' + err) || this.t('coupon.error') || 'Cupom inválido';
    } finally {
      this.couponLoading = false;
      m.redraw();
    }
  }
  removeCoupon() {
    this.couponApplied = null;
    this.couponInput = '';
    this.couponError = '';
  }
  async applyGift() {
    const code = this.giftInput.trim();
    if (!code || this.giftLoading) return;
    this.giftLoading = true;
    this.giftError = '';
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/gift-cards/check', {
        code
      });
      this.giftApplied = {
        code: r.data.code,
        applicable: Number(r.data.applicable) || 0
      };
      this.giftError = '';
    } catch (e) {
      var _e$response$error2, _e$response2;
      const err = (_e$response$error2 = e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) != null ? _e$response$error2 : 'error';
      this.giftApplied = null;
      this.giftError = this.t('gift.' + err) || this.t('gift.error') || 'Gift card inválido';
    } finally {
      this.giftLoading = false;
      m.redraw();
    }
  }
  removeGift() {
    this.giftApplied = null;
    this.giftInput = '';
    this.giftError = '';
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCheckout-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.checkout.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_11__.loginGuard)()) return;
    if ((flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user) {
      this.billing.full_name = flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session.user.displayName();
      this.billing.email = flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session.user.email() || '';
    }
    this.unsub = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__.cartStore.subscribe(() => {
      this.maybeLoadActivationFields();
      m.redraw();
    });
    _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__.cartStore.load().then(() => this.maybeLoadActivationFields()).catch(() => {
      // Falha aqui = checkout fica sem campos de ativação. Avisa explicitamente
      // pra cliente saber que precisa recarregar (sem isso, ficaria preso
      // achando que tudo está OK quando na verdade backend não respondeu).
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error',
        dismissible: true
      }, flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.checkout.load_error', {
        fallback: 'Falha ao carregar carrinho. Recarregue a página.'
      })));
    });
  }

  // Recarrega os fields de ativação se a composição do carrinho mudou
  // (chave = ids ordenados). Evita refetch redundante a cada redraw.
  async maybeLoadActivationFields() {
    const state = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__.cartStore.get();
    const ids = state.items.filter(i => {
      var _i$product;
      return ((_i$product = i.product) == null ? void 0 : _i$product.type) === 'service';
    }).map(i => i.product_id).sort((a, b) => a - b);
    const key = ids.join(',');
    if (key === this.actFieldsLoadedKey) return;
    this.actFieldsLoadedKey = key;
    if (!ids.length) {
      this.actFieldsByProduct = [];
      this.actFieldsLoaded = true;
      return;
    }
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', "/marketplace/checkout-activation-fields?product_ids=".concat(ids.join(',')));
      this.actFieldsByProduct = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.actFieldsByProduct = [];
    } finally {
      this.actFieldsLoaded = true;
      m.redraw();
    }
  }
  onremove(vnode) {
    var _this$unsub;
    super.onremove(vnode);
    (_this$unsub = this.unsub) == null || _this$unsub.call(this);
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.' + k, vars);
  }
  view() {
    var _subItem$product, _state$totals$stripe_, _state$totals, _subItem$product$pric, _subItem$product2, _this$couponApplied$d, _this$couponApplied, _this$giftApplied$app, _this$giftApplied;
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_11__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'));
    const state = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__.cartStore.get();
    const hasPhysical = state.items.some(i => {
      var _i$product2;
      return ((_i$product2 = i.product) == null ? void 0 : _i$product2.type) === 'physical';
    });
    // Encontra o item recorrente (há no máximo um por checkout; o backend
    // garante single-subscription-per-checkout).
    const subItem = state.items.find(i => {
      var _i$product3;
      return ((_i$product3 = i.product) == null ? void 0 : _i$product3.billing_cycle) && i.product.billing_cycle !== 'one_time';
    });
    // Quando o produto suporta dual-billing, o cliente já decidiu mensal/anual
    // no add-to-cart — esse valor mora em selected_cycle. Caímos no
    // billing_cycle padrão pra produtos sem dual.
    const subCycle = (subItem == null ? void 0 : subItem.selected_cycle) || (subItem == null || (_subItem$product = subItem.product) == null ? void 0 : _subItem$product.billing_cycle);
    // O preço cobrado a cada ciclo INCLUI a taxa de processamento (quando
    // o passthrough está ligado). Backend manda essa taxa por ciclo em
    // totals.stripe_fee — somamos pra refletir o que o Stripe vai cobrar
    // de fato em cada renovação.
    const stripeFee = Number((_state$totals$stripe_ = (_state$totals = state.totals) == null ? void 0 : _state$totals.stripe_fee) != null ? _state$totals$stripe_ : 0);
    const subPrice = subItem ? (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(((_subItem$product$pric = (_subItem$product2 = subItem.product) == null ? void 0 : _subItem$product2.price) != null ? _subItem$product$pric : 0) * subItem.quantity + stripeFee) : '';
    return m("div", {
      className: "MpCheckout"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("header", {
      className: "MpCheckout-header"
    }, m("div", {
      className: "MpCheckout-headerTitle"
    }, m("h1", null, this.t('checkout.title'))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.cart'),
      config: m.route.link,
      className: "MpBtn MpBtn--ghost"
    }, m("i", {
      className: "fas fa-chevron-left"
    }), " ", this.t('checkout.back_to_cart') || 'Voltar ao carrinho')), state.loading ? m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_7__["default"], {
      variant: "detail"
    }) : state.items.length === 0 ? m("div", {
      className: "MpCheckout-empty"
    }, m("i", {
      className: "fas fa-shopping-cart"
    }), m("p", null, this.t('cart.empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('cart.go_shop') || 'Ir à loja')) : m("form", {
      className: "MpCheckout-form",
      onsubmit: e => {
        e.preventDefault();
        this.submit();
      }
    }, m("main", {
      className: "MpCheckout-main"
    }, m("section", {
      className: "MpCheckout-section"
    }, m("header", null, m("span", {
      className: "MpCheckout-num"
    }, "1"), m("h2", null, this.t('checkout.contact'))), this.field('full_name', true), m("div", {
      className: "MpCheckout-row"
    }, this.field('email', true, 'email'), this.field('phone'))), hasPhysical && m("section", {
      className: "MpCheckout-section"
    }, m("header", null, m("span", {
      className: "MpCheckout-num"
    }, "2"), m("h2", null, this.t('checkout.shipping'))), this.field('address1', true), this.field('address2'), m("div", {
      className: "MpCheckout-row"
    }, this.field('city', true), this.field('postcode', true)), this.field('country', true)), this.actFieldsByProduct.length > 0 && this.renderActivationSection(hasPhysical ? 3 : 2), m("section", {
      className: "MpCheckout-section"
    }, m("header", null, m("span", {
      className: "MpCheckout-num"
    }, this.notesSectionNum(hasPhysical)), m("h2", null, this.t('checkout.notes'))), m("textarea", {
      className: "MpCheckout-textarea",
      rows: "3",
      placeholder: this.t('checkout.notes_placeholder'),
      value: this.notes,
      oninput: e => this.notes = e.target.value
    }))), m("aside", {
      className: "MpCheckout-side"
    }, m("div", {
      className: "MpCheckout-summary"
    }, m("h3", null, this.t('checkout.summary')), m("ul", {
      className: "MpCheckout-summary-items"
    }, state.items.map(it => this.renderSummaryItem(it))), m("div", {
      className: "MpCheckout-coupon"
    }, this.couponApplied ? m("div", {
      className: "MpCheckout-coupon-applied"
    }, m("div", null, m("i", {
      className: "fas fa-check-circle"
    }), " ", m("strong", null, this.couponApplied.code), m("small", null, "\u2212 ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(this.couponApplied.discount_amount))), m("button", {
      type: "button",
      className: "MpCheckout-coupon-remove",
      onclick: () => this.removeCoupon(),
      title: this.t('coupon.remove')
    }, m("i", {
      className: "fas fa-times"
    }))) : m("div", {
      className: "MpCheckout-coupon-form"
    }, m("input", {
      type: "text",
      className: "MpCheckout-input",
      placeholder: this.t('coupon.placeholder') || 'Código do cupom',
      value: this.couponInput,
      oninput: e => {
        this.couponInput = e.target.value.toUpperCase();
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.applyCoupon();
        }
      }
    }), m("button", {
      type: "button",
      className: "MpBtn MpBtn--outline MpBtn--small",
      disabled: !this.couponInput.trim() || this.couponLoading,
      onclick: () => this.applyCoupon()
    }, this.couponLoading ? m("i", {
      className: "fas fa-circle-notch fa-spin"
    }) : this.t('coupon.apply') || 'Aplicar')), this.couponError && m("div", {
      className: "MpCheckout-coupon-error"
    }, m("i", {
      className: "fas fa-exclamation-circle"
    }), " ", this.couponError)), m("div", {
      className: "MpCheckout-coupon MpCheckout-gift"
    }, this.giftApplied ? m("div", {
      className: "MpCheckout-coupon-applied"
    }, m("div", null, m("i", {
      className: "fas fa-gift"
    }), " ", m("strong", null, this.giftApplied.code), m("small", null, "\u2212 ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(this.giftApplied.applicable))), m("button", {
      type: "button",
      className: "MpCheckout-coupon-remove",
      onclick: () => this.removeGift(),
      title: this.t('gift.remove')
    }, m("i", {
      className: "fas fa-times"
    }))) : m("div", {
      className: "MpCheckout-coupon-form"
    }, m("input", {
      type: "text",
      className: "MpCheckout-input",
      placeholder: this.t('gift.placeholder') || 'Gift card',
      value: this.giftInput,
      oninput: e => {
        this.giftInput = e.target.value.toUpperCase();
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.applyGift();
        }
      }
    }), m("button", {
      type: "button",
      className: "MpBtn MpBtn--outline MpBtn--small",
      disabled: !this.giftInput.trim() || this.giftLoading,
      onclick: () => this.applyGift()
    }, this.giftLoading ? m("i", {
      className: "fas fa-circle-notch fa-spin"
    }) : this.t('gift.apply') || 'Aplicar')), this.giftError && m("div", {
      className: "MpCheckout-coupon-error"
    }, m("i", {
      className: "fas fa-exclamation-circle"
    }), " ", this.giftError)), m("div", {
      className: "MpCheckout-summary-totals"
    }, m("div", {
      className: "MpCheckout-summary-row"
    }, m("span", null, this.t('cart.subtotal')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(state.totals.subtotal))), state.totals.shipping > 0 && m("div", {
      className: "MpCheckout-summary-row"
    }, m("span", null, this.t('cart.shipping')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(state.totals.shipping))), this.couponApplied && m("div", {
      className: "MpCheckout-summary-row MpCheckout-summary-row--discount"
    }, m("span", null, this.t('coupon.discount_label', {
      code: this.couponApplied.code
    }) || "Desconto (".concat(this.couponApplied.code, ")")), m("strong", null, "\u2212 ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(this.couponApplied.discount_amount))), this.giftApplied && m("div", {
      className: "MpCheckout-summary-row MpCheckout-summary-row--discount"
    }, m("span", null, m("i", {
      className: "fas fa-gift"
    }), " ", this.giftApplied.code), m("strong", null, "\u2212 ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(this.giftApplied.applicable))), (_stripe_fee => {
      const fee = (_stripe_fee = state.totals.stripe_fee) != null ? _stripe_fee : 0;
      if (fee <= 0) return null;
      return m("div", {
        className: "MpCheckout-summary-row"
      }, m("span", {
        title: this.t('checkout.fee_hint') || 'Taxa de processamento'
      }, this.t('checkout.processing_fee') || 'Taxa de processamento', m("i", {
        className: "fas fa-info-circle MpCheckout-feeInfo"
      })), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(fee)));
    })(), m("div", {
      className: "MpCheckout-summary-row MpCheckout-summary-row--total"
    }, m("span", null, this.t('cart.total')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(Math.max(0, state.totals.total - ((_this$couponApplied$d = (_this$couponApplied = this.couponApplied) == null ? void 0 : _this$couponApplied.discount_amount) != null ? _this$couponApplied$d : 0) - ((_this$giftApplied$app = (_this$giftApplied = this.giftApplied) == null ? void 0 : _this$giftApplied.applicable) != null ? _this$giftApplied$app : 0)))))), subCycle && m("div", {
      className: "MpCheckout-subNotice"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), m("div", null, m("strong", null, this.t('checkout.subscription_notice')), m("small", null, subCycle === 'yearly' ? this.t('checkout.subscription_yearly_hint', {
      price: subPrice
    }) : this.t('checkout.subscription_monthly_hint', {
      price: subPrice
    })))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_6___default()), {
      type: "submit",
      className: "MpBtn MpBtn--primary MpCheckout-payBtn",
      loading: this.submitting
    }, ((_this$couponApplied$d2, _this$couponApplied2, _this$giftApplied$app2, _this$giftApplied2) => {
      const allFree = state.items.length > 0 && state.items.every(i => {
        var _i$product4, _i$product$price, _i$product5;
        return ((_i$product4 = i.product) == null ? void 0 : _i$product4.is_open_source) || ((_i$product$price = (_i$product5 = i.product) == null ? void 0 : _i$product5.price) != null ? _i$product$price : 0) === 0;
      });
      const finalTotal = Math.max(0, state.totals.total - ((_this$couponApplied$d2 = (_this$couponApplied2 = this.couponApplied) == null ? void 0 : _this$couponApplied2.discount_amount) != null ? _this$couponApplied$d2 : 0) - ((_this$giftApplied$app2 = (_this$giftApplied2 = this.giftApplied) == null ? void 0 : _this$giftApplied2.applicable) != null ? _this$giftApplied$app2 : 0));
      const isFree = allFree || finalTotal <= 0;
      if (isFree) {
        return m('[', null, m("i", {
          className: "fas fa-check"
        }), " ", this.t('checkout.finish') || 'Finalizar');
      }
      return m('[', null, m("i", {
        className: "fas fa-lock"
      }), " ", subCycle ? this.t('checkout.subscribe') : this.t('checkout.pay'));
    })()), m("div", {
      className: "MpCheckout-secure"
    }, m("i", {
      className: "fas fa-shield-alt"
    }), " ", this.t('checkout.secure'))))));
  }
  renderSummaryItem(it) {
    var _p$price;
    const p = it.product;
    // Ciclo efetivo: se o cliente escolheu mensal/anual em produto dual,
    // selected_cycle vence o billing_cycle default do produto.
    const cycle = it.selected_cycle || (p == null ? void 0 : p.billing_cycle) || 'one_time';
    const cycleLabel = cycle === 'monthly' ? this.t('checkout.cycle_monthly') || 'Mensal' : cycle === 'yearly' ? this.t('checkout.cycle_yearly') || 'Anual' : this.t('checkout.cycle_one_time') || 'Único';
    const cycleIcon = cycle === 'one_time' ? 'fas fa-shopping-bag' : 'fas fa-sync-alt';
    const cycleCls = cycle === 'one_time' ? '' : 'MpChip--sub';
    const isService = (p == null ? void 0 : p.type) === 'service';
    return m("li", {
      key: it.id,
      className: "MpCheckout-summary-item"
    }, m("div", {
      className: "MpCheckout-summary-item-img"
    }, p != null && p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: isService ? 'fas fa-concierge-bell' : 'fas fa-cube'
    })), m("div", {
      className: "MpCheckout-summary-item-body"
    }, m("div", {
      className: "MpCheckout-summary-item-name"
    }, p == null ? void 0 : p.name), m("div", {
      className: "MpCheckout-summary-item-meta"
    }, m("span", {
      className: 'MpChip ' + cycleCls
    }, m("i", {
      className: cycleIcon
    }), " ", cycleLabel), isService && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-concierge-bell"
    }), " ", this.t('checkout.service_chip') || 'Serviço'), it.quantity > 1 && m("small", null, "\xD7 ", it.quantity))), m("div", {
      className: "MpCheckout-summary-item-price"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(((_p$price = p == null ? void 0 : p.price) != null ? _p$price : 0) * it.quantity)));
  }
  field(name, required, type) {
    if (required === void 0) {
      required = false;
    }
    if (type === void 0) {
      type = 'text';
    }
    return m("div", {
      className: "MpCheckout-field"
    }, m("label", null, this.t('checkout.field.' + name), required && m("span", {
      className: "MpCheckout-req"
    }, "*")), m("input", {
      className: "MpCheckout-input",
      type: type,
      required: required,
      value: this.billing[name],
      oninput: e => this.billing[name] = e.target.value
    }));
  }
  notesSectionNum(hasPhysical) {
    let n = 2;
    if (hasPhysical) n++;
    if (this.actFieldsByProduct.length > 0) n++;
    return n;
  }
  renderActivationSection(num) {
    return m("section", {
      className: "MpCheckout-section MpCheckout-section--activation"
    }, m("header", null, m("span", {
      className: "MpCheckout-num"
    }, num), m("h2", null, this.t('checkout.activation_title') || 'Configuração do serviço')), m("p", {
      className: "MpCheckout-section-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), ' ', this.t('checkout.activation_hint') || 'Estes dados serão usados pelo administrador para ativar seu serviço após o pagamento.'), this.actFieldsByProduct.map(group => m("div", {
      className: "MpCheckout-actGroup",
      key: group.product_id
    }, m("div", {
      className: "MpCheckout-actGroup-head"
    }, m("i", {
      className: "fas fa-concierge-bell"
    }), m("span", null, group.product_name)), group.fields.map(f => {
      var _this$actValueMap$f$i, _this$actValueMap$f$i2;
      return m("div", {
        className: "MpCheckout-field",
        key: f.id
      }, m("label", null, f.label, f.required && m("span", {
        className: "MpCheckout-req"
      }, "*"), f.instruction_image_url && m("span", {
        className: "MpTooltip",
        "data-tooltip": this.t('checkout.activation_manual') || 'Ver manual'
      }, m("button", {
        type: "button",
        className: "MpCheckout-actField-manualBtn",
        "aria-label": this.t('checkout.activation_manual') || 'Ver manual',
        onclick: () => {
          this.actManualOpen = {
            url: f.instruction_image_url,
            label: f.label
          };
          m.redraw();
        }
      }, m("i", {
        className: "fas fa-book-open"
      })))), f.type === 'textarea' ? m("textarea", {
        className: "MpCheckout-textarea",
        rows: "3",
        required: f.required,
        value: (_this$actValueMap$f$i = this.actValueMap[f.id]) != null ? _this$actValueMap$f$i : '',
        oninput: e => {
          this.actValueMap[f.id] = e.target.value;
        }
      }) : m("input", {
        type: "text",
        className: "MpCheckout-input",
        required: f.required,
        value: (_this$actValueMap$f$i2 = this.actValueMap[f.id]) != null ? _this$actValueMap$f$i2 : '',
        oninput: e => {
          this.actValueMap[f.id] = e.target.value;
        }
      }));
    }))), this.actManualOpen && this.renderManualModal());
  }
  renderManualModal() {
    const m2 = this.actManualOpen;
    const close = () => {
      this.actManualOpen = null;
      m.redraw();
    };
    return m("div", {
      className: "MpLightbox",
      onclick: close,
      onkeydown: e => {
        if (e.key === 'Escape') close();
      },
      tabindex: "0",
      oncreate: vnode => vnode.dom.focus()
    }, m("button", {
      type: "button",
      className: "MpLightbox-close",
      onclick: e => {
        e.stopPropagation();
        close();
      },
      title: this.t('checkout.activation_manual_close') || 'Fechar'
    }, m("i", {
      className: "fas fa-times"
    })), m("img", {
      className: "MpLightbox-img",
      src: m2.url,
      alt: m2.label,
      onclick: e => e.stopPropagation()
    }), m("div", {
      className: "MpLightbox-counter"
    }, m("i", {
      className: "fas fa-book-open"
    }), " ", m2.label));
  }
  async submit() {
    if (this.submitting) return;
    this.submitting = true;
    try {
      var _this$couponApplied3, _this$giftApplied3, _r$data$stripe_url, _r$data2, _r$data$redirect, _r$data3;
      const activation_values = Object.entries(this.actValueMap).map(_ref => {
        let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 2),
          fid = _ref2[0],
          val = _ref2[1];
        return {
          field_id: Number(fid),
          value: val
        };
      }).filter(v => v.field_id > 0);
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/checkout', {
        coupon_code: (_this$couponApplied3 = this.couponApplied) == null ? void 0 : _this$couponApplied3.code,
        gift_card_code: (_this$giftApplied3 = this.giftApplied) == null ? void 0 : _this$giftApplied3.code,
        billing: this.billing,
        notes: this.notes,
        activation_values
      });
      // Defesa contra open-redirect: só aceita Stripe Checkout (HTTPS) e
      // rotas internas (path-relative). Backend é trusted, mas o cliente faz
      // a navegação final — vale validar de novo aqui pra reduzir blast
      // radius caso a resposta seja manipulada (MITM, XSS de extensão, etc.).
      const stripeUrl = String((_r$data$stripe_url = (_r$data2 = r.data) == null ? void 0 : _r$data2.stripe_url) != null ? _r$data$stripe_url : '');
      if (stripeUrl && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(stripeUrl)) {
        window.location.href = stripeUrl;
        return;
      }
      const redirect = String((_r$data$redirect = (_r$data3 = r.data) == null ? void 0 : _r$data3.redirect) != null ? _r$data$redirect : '');
      if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
        m.route.set(redirect);
      }
    } catch (e) {
      var _e$response$error3, _e$response3, _e$response4;
      const err = (_e$response$error3 = e == null || (_e$response3 = e.response) == null ? void 0 : _e$response3.error) != null ? _e$response$error3 : 'error';
      // Defesa anti-duplicação: backend rejeitou itens que o cliente já
      // possui. Mostra os nomes específicos pra ele saber o que tirar
      // do carrinho. O cart agora bloqueia já no add(), então isso só
      // dispara em estados raros (carrinho velho de antes da compra).
      if (err === 'already_owned' && Array.isArray(e == null || (_e$response4 = e.response) == null ? void 0 : _e$response4.duplicates)) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'warning'
        }, this.t('checkout.error.already_owned_list', {
          items: e.response.duplicates.join(', ')
        }) || 'Você já possui: ' + e.response.duplicates.join(', '));
      } else {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'error'
        }, this.t('checkout.error.' + err, {
          fallback: this.t('checkout.error.generic')
        }));
      }
    } finally {
      this.submitting = false;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CheckoutPage', CheckoutPage);

/***/ },

/***/ "./src/forum/components/CheckoutSuccessPage.tsx"
/*!******************************************************!*\
  !*** ./src/forum/components/CheckoutSuccessPage.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CheckoutSuccessPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");








const REDIRECT_SECONDS = 8;
class CheckoutSuccessPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "order", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "polls", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "redirectTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "countdown", REDIRECT_SECONDS);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "redirectCancelled", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpSuccess-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.success.title')));
    this.poll();
  }
  onremove(vnode) {
    super.onremove(vnode);
    this.stopCountdown();
  }
  async poll() {
    const id = m.route.param('id');
    // Stripe redireciona com ?session_id={CHECKOUT_SESSION_ID}; o backend
    // exige um destes (session_id, reference, ou ator dono) para liberar
    // o status — id sozinho é enumerable.
    const qs = new URLSearchParams(window.location.search);
    const params = new URLSearchParams();
    const sessionId = qs.get('session_id');
    const reference = qs.get('reference');
    if (sessionId) params.set('session_id', sessionId);
    if (reference) params.set('reference', reference);
    const qstr = params.toString();
    const url = qstr ? "/marketplace/checkout/".concat(id, "?").concat(qstr) : "/marketplace/checkout/".concat(id);
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', url);
      this.order = r.data;
    } catch (_unused) {
      /* ignore */
    } finally {
      this.loading = false;
      m.redraw();
    }
    if (this.order && this.order.payment_status === 'pending' && this.polls < 10) {
      this.polls++;
      setTimeout(() => this.poll(), 2500);
      return;
    }
    this.maybeStartCountdown();
  }
  getRedirectTarget() {
    var _this$order, _this$order$items, _this$order2;
    const paid = ((_this$order = this.order) == null ? void 0 : _this$order.payment_status) === 'paid';
    if (!paid) return null;
    const items = (_this$order$items = (_this$order2 = this.order) == null ? void 0 : _this$order2.items) != null ? _this$order$items : [];
    const hasPackage = items.some(it => it.package_name);
    const hasCourse = items.some(it => it.product_type === 'course');
    const hasSubscription = items.some(it => it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly');
    const hasDigital = items.some(it => it.product_type === 'digital' && !it.package_name);
    if (hasPackage || hasSubscription && items.some(it => it.package_name)) {
      return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.packages');
    }
    if (hasCourse) return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses');
    if (hasDigital) return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.downloads');
    return null;
  }
  maybeStartCountdown() {
    if (this.redirectTimer || this.redirectCancelled) return;
    const target = this.getRedirectTarget();
    if (!target) return;
    this.countdown = REDIRECT_SECONDS;
    this.redirectTimer = setInterval(() => {
      this.countdown--;
      m.redraw();
      if (this.countdown <= 0) {
        this.stopCountdown();
        m.route.set(target);
      }
    }, 1000);
  }
  stopCountdown() {
    if (this.redirectTimer) {
      clearInterval(this.redirectTimer);
      this.redirectTimer = null;
    }
  }
  cancelRedirect() {
    this.redirectCancelled = true;
    this.stopCountdown();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.' + k, vars);
  }
  view() {
    var _this$order$items2;
    if (this.loading) {
      return m("div", {
        className: "MpSuccess"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_5__["default"], {
        variant: "detail"
      }));
    }
    if (!this.order) {
      return m("div", {
        className: "MpSuccess"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m("div", {
        className: "MpSuccess-card MpSuccess-card--notfound"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), m("h1", null, this.t('success.not_found'))));
    }
    const paid = this.order.payment_status === 'paid';
    const items = (_this$order$items2 = this.order.items) != null ? _this$order$items2 : [];
    const hasDigital = items.some(it => it.product_type === 'digital' && !it.package_name);
    const hasPackage = items.some(it => it.package_name);
    const hasCourse = items.some(it => it.product_type === 'course');
    // Serviços com ativação MANUAL — destacados separadamente para deixar
    // claro ao cliente que NÃO é automático (vai esperar o admin processar).
    // Filtro só por flag manual_activation (já vem true só pra serviços
    // configurados como manual no backend); evita falsos negativos por
    // product_type snapshot defasado.
    const manualServices = items.filter(it => Boolean(it.manual_activation));
    const autoServices = items.filter(it => it.product_type === 'service' && !it.manual_activation);
    // Assinaturas: mostra o card "active" só pras que NÃO são manuais.
    // Para assinatura+manual, o card de manual já cobre o aviso e o card
    // verde de "active" iria contradizer (ainda não está realmente liberado).
    const subItems = items.filter(it => (it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly') && !it.manual_activation);
    const hasSubscription = subItems.length > 0;
    return m("div", {
      className: "MpSuccess"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), this.renderHero(paid), paid && m("div", {
      className: "MpSuccess-steps"
    }, hasPackage && this.renderStepComposer(items), hasCourse && this.renderStepCourse(items), hasDigital && this.renderStepDownloads(items), manualServices.length > 0 && this.renderStepManualService(manualServices), autoServices.length > 0 && this.renderStepService(autoServices), hasSubscription && this.renderStepSubscription(subItems)), !paid && this.renderPending(), this.renderActions(paid, hasPackage, hasDigital, autoServices.length > 0 || manualServices.length > 0));
  }
  renderHero(paid) {
    const redirecting = this.getRedirectTarget() && this.redirectTimer && !this.redirectCancelled;
    const pct = redirecting ? this.countdown / REDIRECT_SECONDS * 100 : 0;
    return m("header", {
      className: "MpSuccess-hero ".concat(paid ? 'is-paid' : 'is-pending')
    }, m("div", {
      className: "MpSuccess-heroIcon"
    }, m("i", {
      className: "fas ".concat(paid ? 'fa-check' : 'fa-hourglass-half')
    })), m("h1", {
      className: "MpSuccess-heroTitle"
    }, paid ? this.t('success.paid_title') : this.t('success.pending_title')), m("p", {
      className: "MpSuccess-heroSub"
    }, paid ? this.t('success.paid_sub') || 'Pedido confirmado. Veja abaixo os próximos passos.' : this.t('success.pending_sub') || 'Aguardando confirmação de pagamento…'), m("div", {
      className: "MpSuccess-meta"
    }, m("div", {
      className: "MpSuccess-metaItem"
    }, m("span", {
      className: "label"
    }, this.t('success.reference')), m("strong", null, this.order.reference)), m("div", {
      className: "MpSuccess-metaItem"
    }, m("span", {
      className: "label"
    }, this.t('cart.total')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(this.order.total)))), redirecting && m("div", {
      className: "MpSuccess-redirect"
    }, m("div", {
      className: "MpSuccess-redirect-bar"
    }, m("span", {
      style: {
        width: pct + '%'
      }
    })), m("div", {
      className: "MpSuccess-redirect-text"
    }, m("i", {
      className: "fas fa-arrow-right"
    }), this.t('success.redirecting_generic', {
      count: this.countdown
    }) || "Redirecionando em ".concat(this.countdown, "s\u2026"), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.cancelRedirect()
    }, this.t('success.cancel_redirect') || 'Cancelar'))));
  }

  // ── Card de próximo passo: Composer
  renderStepComposer(items) {
    const pkgItems = items.filter(it => it.package_name);
    return m("section", {
      className: "MpSuccess-step MpSuccess-step--composer"
    }, m("div", {
      className: "MpSuccess-step-icon"
    }, m("i", {
      className: "fab fa-php"
    })), m("div", {
      className: "MpSuccess-step-body"
    }, m("h3", null, this.t('success.step_composer_title') || 'Pacotes Composer'), m("p", null, this.t('success.step_composer_hint') || 'Configure o repositório Composer no seu Flarum e instale com composer require.'), m("ul", {
      className: "MpSuccess-step-list"
    }, pkgItems.map(it => m("li", {
      key: it.id
    }, m("code", null, it.package_name)))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.packages'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary",
      onclick: () => this.stopCountdown()
    }, m("i", {
      className: "fas fa-arrow-right"
    }), " ", this.t('success.go_packages'))));
  }

  // ── Card de próximo passo: Curso
  renderStepCourse(items) {
    const cItems = items.filter(it => it.product_type === 'course');
    return m("section", {
      className: "MpSuccess-step MpSuccess-step--course"
    }, m("div", {
      className: "MpSuccess-step-icon"
    }, m("i", {
      className: "fas fa-graduation-cap"
    })), m("div", {
      className: "MpSuccess-step-body"
    }, m("h3", null, this.t('success.step_course_title') || 'Seus cursos'), m("p", null, this.t('success.step_course_hint') || 'O acesso ao curso foi liberado. Comece a assistir agora.'), m("ul", {
      className: "MpSuccess-step-list"
    }, cItems.map(it => m("li", {
      key: it.id
    }, m("i", {
      className: "fas fa-circle-play"
    }), " ", it.product_name))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary",
      onclick: () => this.stopCountdown()
    }, m("i", {
      className: "fas fa-arrow-right"
    }), " ", this.t('success.go_courses') || 'Acessar meus cursos')));
  }

  // ── Card de próximo passo: Downloads
  renderStepDownloads(items) {
    const dItems = items.filter(it => it.product_type === 'digital' && !it.package_name);
    return m("section", {
      className: "MpSuccess-step MpSuccess-step--downloads"
    }, m("div", {
      className: "MpSuccess-step-icon"
    }, m("i", {
      className: "fas fa-cloud-download-alt"
    })), m("div", {
      className: "MpSuccess-step-body"
    }, m("h3", null, this.t('success.step_downloads_title') || 'Downloads digitais'), m("p", null, this.t('success.step_downloads_hint') || 'Seus arquivos estão prontos para download. Baixe quando quiser.'), m("ul", {
      className: "MpSuccess-step-list"
    }, dItems.map(it => m("li", {
      key: it.id
    }, m("i", {
      className: "fas fa-file-archive"
    }), " ", it.product_name))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.downloads'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary",
      onclick: () => this.stopCountdown()
    }, m("i", {
      className: "fas fa-download"
    }), " ", this.t('success.go_downloads'))));
  }

  // ── Card de próximo passo: Serviço com ATIVAÇÃO MANUAL
  // Diferente do Service automático: destaca claramente que precisa de
  // intervenção do admin, lista cada serviço por nome e informa o canal
  // (e-mail + área do pedido).
  renderStepManualService(items) {
    return m("section", {
      className: "MpSuccess-step MpSuccess-step--manual"
    }, m("div", {
      className: "MpSuccess-step-icon"
    }, m("i", {
      className: "fas fa-bolt"
    })), m("div", {
      className: "MpSuccess-step-body"
    }, m("h3", null, this.t('success.step_manual_title') || 'Aguardando ativação manual'), m("p", null, items.length === 1 ? this.t('success.step_manual_hint_one', {
      name: items[0].product_name
    }) || "A ativa\xE7\xE3o de \"".concat(items[0].product_name, "\" \xE9 manual e ser\xE1 processada pela nossa equipe em breve.") : this.t('success.step_manual_hint_many') || 'Os serviços abaixo precisam de ativação manual e serão processados pela nossa equipe em breve.'), m("ul", {
      className: "MpSuccess-step-list"
    }, items.map(it => m("li", {
      key: it.id
    }, m("i", {
      className: "fas fa-clock"
    }), " ", m("strong", null, it.product_name), m("span", {
      className: "MpChip MpChip--manual",
      style: {
        marginLeft: 8
      }
    }, m("i", {
      className: "fas fa-bolt"
    }), " ", this.t('success.manual_chip') || 'Ativação manual')))), m("div", {
      className: "MpSuccess-step-note"
    }, m("i", {
      className: "fas fa-envelope"
    }), m("span", null, this.t('success.step_manual_contact') || 'Você receberá um e-mail assim que a ativação for concluída, com todos os dados de acesso. Também pode acompanhar pela área do pedido.')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.order.detail', {
        id: this.order.id
      }),
      config: m.route.link,
      className: "MpBtn MpBtn--outline",
      onclick: () => this.cancelRedirect()
    }, m("i", {
      className: "fas fa-receipt"
    }), " ", this.t('success.go_order') || 'Ver pedido')));
  }

  // ── Card de próximo passo: Service (SaaS) — SEM download nem Composer
  renderStepService(items) {
    const sItems = items;
    return m("section", {
      className: "MpSuccess-step MpSuccess-step--service"
    }, m("div", {
      className: "MpSuccess-step-icon"
    }, m("i", {
      className: "fas fa-concierge-bell"
    })), m("div", {
      className: "MpSuccess-step-body"
    }, m("h3", null, this.t('success.step_service_title') || 'Serviços contratados'), m("p", null, this.t('success.step_service_hint') || 'Seu acesso foi ativado. Entraremos em contato pelo e-mail cadastrado com as instruções de acesso.'), m("ul", {
      className: "MpSuccess-step-list"
    }, sItems.map(it => m("li", {
      key: it.id
    }, m("i", {
      className: "fas fa-circle-check"
    }), " ", it.product_name, (it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly') && m("span", {
      className: "MpChip MpChip--sub",
      style: {
        marginLeft: 6
      }
    }, m("i", {
      className: "fas fa-sync-alt"
    }), ' ', it.billing_cycle === 'yearly' ? this.t('checkout.cycle_yearly') : this.t('checkout.cycle_monthly'))))), m("div", {
      className: "MpSuccess-step-note"
    }, m("i", {
      className: "fas fa-envelope"
    }), m("span", null, this.t('success.step_service_contact') || 'Verifique seu e-mail em instantes. Se não receber em 10 minutos, entre em contato com o suporte.'))));
  }

  // ── Card de próximo passo: Subscription
  renderStepSubscription(items) {
    // Já recebe lista filtrada (sem manuais) em paid path; defesa em
    // profundidade caso algum caller passe a lista completa.
    const subItems = items.filter(it => (it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly') && !it.manual_activation);
    return m("section", {
      className: "MpSuccess-step MpSuccess-step--sub"
    }, m("div", {
      className: "MpSuccess-step-icon"
    }, m("i", {
      className: "fas fa-sync-alt"
    })), m("div", {
      className: "MpSuccess-step-body"
    }, m("h3", null, this.t('success.step_sub_title') || 'Assinatura ativa'), m("p", null, this.t('success.step_sub_hint') || 'Você pode gerenciar sua assinatura a qualquer momento em Minhas assinaturas.'), m("ul", {
      className: "MpSuccess-step-list"
    }, subItems.map(it => m("li", {
      key: it.id
    }, m("i", {
      className: "fas fa-circle-check"
    }), " ", it.product_name, " \u2014", ' ', m("em", null, it.billing_cycle === 'yearly' ? this.t('checkout.cycle_yearly') : this.t('checkout.cycle_monthly'))))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.subscriptions'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline",
      onclick: () => this.stopCountdown()
    }, m("i", {
      className: "fas fa-cog"
    }), " ", this.t('success.go_subscriptions') || 'Gerenciar assinaturas')));
  }
  renderPending() {
    return m("section", {
      className: "MpSuccess-pending"
    }, m("i", {
      className: "fas fa-spinner fa-spin"
    }), m("div", null, m("strong", null, this.t('success.waiting_payment')), m("p", null, this.t('success.waiting_payment_hint') || 'Assim que o Stripe confirmar, seus itens serão liberados automaticamente.')));
  }
  renderActions(paid, hasPackage, hasDigital, hasService) {
    return m("footer", {
      className: "MpSuccess-footer"
    }, m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.orders'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline",
      onclick: () => this.cancelRedirect()
    }, m("i", {
      className: "fas fa-list-ul"
    }), " ", this.t('success.view_orders')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--ghost",
      onclick: () => this.cancelRedirect()
    }, this.t('success.continue'), " ", m("i", {
      className: "fas fa-arrow-right"
    })));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CheckoutSuccessPage', CheckoutSuccessPage);

/***/ },

/***/ "./src/forum/components/CollectionPage.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/CollectionPage.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CollectionPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");








/**
 * Vitrine de uma coleção: cabeçalho + grade dos produtos na ordem curada.
 */
class CollectionPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "data", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notFound", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.collections.' + k, vars);
  }
  get slug() {
    return m.route.param('slug');
  }
  async load() {
    this.loading = true;
    this.notFound = false;
    m.redraw();
    try {
      var _r$data, _this$data$name, _this$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/collections/' + encodeURIComponent(this.slug));
      this.data = (_r$data = r.data) != null ? _r$data : null;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()((_this$data$name = (_this$data = this.data) == null ? void 0 : _this$data.name) != null ? _this$data$name : this.t('title')));
    } catch (e) {
      this.notFound = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  view() {
    var _this$data$products;
    return m("div", {
      className: "MpAccount MpCollection"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), this.loading ? m("div", {
      className: "MpWishlist-loading"
    }, m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default()), null)) : this.notFound || !this.data ? m("section", {
      className: "MpAccount-section"
    }, m("p", {
      className: "MpWishlist-empty"
    }, this.t('not_found')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, this.t('back_to_shop'))) : m('[', null, m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.data.name), this.data.description && m("span", {
      className: "MpAccount-count"
    }, this.data.description))), m("section", {
      className: "MpAccount-section"
    }, ((_this$data$products = this.data.products) != null ? _this$data$products : []).length === 0 ? m("p", {
      className: "MpWishlist-empty"
    }, this.t('no_products')) : m("div", {
      className: "MpWishlist-grid"
    }, this.data.products.map(p => this.renderCard(p))))));
  }
  renderCard(p) {
    var _p$seller;
    const isFree = !!p.is_open_source;
    const href = flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.product', {
      id: p.id
    });
    const onSale = !!p.on_sale && p.sale_price != null;
    return m("div", {
      className: "MpWishlist-card",
      key: p.id
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpWishlist-cardImg"
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: "fas fa-box-open"
    })), m("div", {
      className: "MpWishlist-cardBody"
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpWishlist-cardName"
    }, p.name), ((_p$seller = p.seller) == null ? void 0 : _p$seller.store_name) && m("div", {
      className: "MpWishlist-cardSeller"
    }, p.seller.store_name), m("div", {
      className: "MpWishlist-cardPrice"
    }, isFree ? this.t('free_price') : onSale ? m('[', null, m("s", {
      className: "MpShop-priceWas"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(p.price)), " ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(p.sale_price)) : (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(p.price))), m("div", {
      className: "MpWishlist-cardActions"
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpBtn MpBtn--small MpBtn--primary"
    }, this.t('view'))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CollectionPage', CollectionPage);

/***/ },

/***/ "./src/forum/components/CollectionsPage.tsx"
/*!**************************************************!*\
  !*** ./src/forum/components/CollectionsPage.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CollectionsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");







/**
 * Índice de coleções da loja: cada coleção linka para sua vitrine.
 */
class CollectionsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "items", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(this.t('title')));
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.collections.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/collections');
      this.items = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.items = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  view() {
    return m("div", {
      className: "MpAccount MpCollections"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title')))), m("section", {
      className: "MpAccount-section"
    }, this.loading ? m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default()), null) : this.items.length === 0 ? m("p", {
      className: "MpWishlist-empty"
    }, this.t('empty')) : m("div", {
      className: "MpCollections-grid"
    }, this.items.map(c => m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.collection', {
        slug: c.slug
      }),
      config: m.route.link,
      className: "MpCollections-card",
      key: c.slug
    }, m("h3", null, c.name), c.description && m("p", null, c.description), m("span", {
      className: "MpCollections-count"
    }, this.t('count', {
      n: c.count
    })))))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CollectionsPage', CollectionsPage);

/***/ },

/***/ "./src/forum/components/ConversationPage.tsx"
/*!***************************************************!*\
  !*** ./src/forum/components/ConversationPage.tsx ***!
  \***************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ConversationPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/helpers/humanTime */ "flarum/common/helpers/humanTime");
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_maskSensitive__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/maskSensitive */ "./src/common/utils/maskSensitive.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");











/**
 * Vitrine de uma conversa: historico de mensagens (minhas a direita, do outro
 * a esquerda) + resposta. Tempo real via polling (8s) e refetch ao focar a
 * aba, sem push (mesmo padrao do resto do marketplace).
 */
class ConversationPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notFound", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "thread", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "sending", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attachment", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attachPreview", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "inputEl", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "timer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "onFocus", () => this.load(true));
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "lastCount", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "scrollPending", true);
  }
  apiUrl() {
    return (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum) && typeof (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum).attribute === 'function' ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') : '/api';
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.loginGuard)()) return;
    this.load();
    this.timer = setInterval(() => this.load(true), 8000);
    window.addEventListener('focus', this.onFocus);
  }
  onremove(vnode) {
    super.onremove(vnode);
    if (this.timer) clearInterval(this.timer);
    window.removeEventListener('focus', this.onFocus);
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.messages.' + k, vars);
  }
  get id() {
    return parseInt(m.route.param('id') || '0', 10);
  }
  async load(silent) {
    if (silent === void 0) {
      silent = false;
    }
    if (!silent) {
      this.loading = true;
      m.redraw();
    }
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', '/marketplace/my/conversations/' + this.id);
      this.thread = (_r$data = r.data) != null ? _r$data : null;
      if (this.thread) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.thread.other_name));
        // Desce pra ultima mensagem no load inicial e quando chega mensagem nova
        // (polling), sem forcar scroll se nada mudou.
        const count = this.thread.messages.length;
        if (count !== this.lastCount) this.scrollPending = true;
        this.lastCount = count;
      }
    } catch (e) {
      if (!silent) this.notFound = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  pickImage(file) {
    if (this.attachPreview) URL.revokeObjectURL(this.attachPreview);
    this.attachment = file;
    this.attachPreview = file ? URL.createObjectURL(file) : null;
  }
  clearImage() {
    if (this.attachPreview) URL.revokeObjectURL(this.attachPreview);
    this.attachment = null;
    this.attachPreview = null;
  }
  autogrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }
  async reply() {
    const body = this.draft.trim();
    if (!body && !this.attachment || this.sending) return;
    this.sending = true;
    m.redraw();
    try {
      if (this.attachment) {
        const fd = new FormData();
        fd.append('conversation_id', String(this.id));
        fd.append('body', body);
        fd.append('image', this.attachment);
        await flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().request({
          method: 'POST',
          url: this.apiUrl() + '/marketplace/my/conversations',
          body: fd,
          serialize: d => d
        });
      } else {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/my/conversations', {
          conversation_id: this.id,
          body
        });
      }
      this.draft = '';
      this.clearImage();
      if (this.inputEl) this.inputEl.style.height = '';
      await this.load(true);
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('send_failed'));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpConversation"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_7__.MpNavHelper)(), this.loading ? m("div", {
      className: "MpWishlist-loading"
    }, m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), null)) : this.notFound || !this.thread ? m("section", {
      className: "MpAccount-section"
    }, m("p", {
      className: "MpWishlist-empty"
    }, this.t('not_found')), m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.messages'),
      icon: "fas fa-arrow-left"
    }, this.t('back'))) : m('[', null, m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.thread.other_name)), m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.messages'),
      icon: "fas fa-arrow-left"
    }, this.t('back'))), m("section", {
      className: "MpAccount-section"
    }, m("div", {
      className: "MpConversation-thread",
      oncreate: v => this.maybeScroll(v.dom),
      onupdate: v => this.maybeScroll(v.dom)
    }, this.thread.messages.map(msg => this.renderBubble(msg))), m("div", {
      className: "MpConversation-reply"
    }, this.attachPreview && m("div", {
      className: "MpConversation-attachPreview"
    }, m("img", {
      src: this.attachPreview,
      alt: ""
    }), m("button", {
      type: "button",
      className: "MpConversation-attachRemove",
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('remove_image')),
      onclick: () => {
        this.clearImage();
        m.redraw();
      }
    }, m("i", {
      className: "fas fa-times"
    }))), m("div", {
      className: "MpConversation-composer"
    }, m("label", {
      className: "MpConversation-attachBtn",
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('attach_image'))
    }, m("i", {
      className: "fas fa-paperclip"
    }), m("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/gif,image/webp",
      className: "MpConversation-fileInput",
      "aria-label": flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('attach_image')),
      onchange: e => {
        const input = e.target;
        this.pickImage(input.files && input.files[0] ? input.files[0] : null);
        input.value = '';
        m.redraw();
      }
    })), m("textarea", {
      className: "MpConversation-input",
      rows: 1,
      value: this.draft,
      maxlength: 5000,
      placeholder: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('placeholder')),
      oncreate: v => this.inputEl = v.dom,
      oninput: e => {
        this.draft = e.target.value;
        this.autogrow(e.target);
      },
      onkeydown: e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.reply();
        }
      }
    }), m("button", {
      type: "button",
      className: "MpConversation-sendBtn",
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('send')),
      "aria-label": flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('send')),
      disabled: !this.draft.trim() && !this.attachment || this.sending,
      onclick: () => this.reply()
    }, m("i", {
      className: this.sending ? 'fas fa-spinner fa-spin' : 'fas fa-paper-plane'
    })))))));
  }
  maybeScroll(dom) {
    if (!this.scrollPending || !dom) return;
    dom.scrollTop = dom.scrollHeight;
    this.scrollPending = false;
  }
  renderBubble(msg) {
    const imgUrl = msg.attachment ? this.apiUrl() + msg.attachment : null;
    return m("div", {
      className: 'MpConversation-msg' + (msg.mine ? ' is-mine' : ''),
      key: msg.id
    }, m("div", {
      className: "MpConversation-bubble"
    }, imgUrl && m("a", {
      href: imgUrl,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "MpConversation-imgLink",
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('view_image'))
    }, m("img", {
      className: "MpConversation-img",
      src: imgUrl,
      alt: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('image_alt')),
      loading: "lazy"
    })), msg.body && m("span", {
      className: "MpConversation-text"
    }, (0,_common_utils_maskSensitive__WEBPACK_IMPORTED_MODULE_9__.maskSensitive)(msg.body))), msg.created_at && m("span", {
      className: "MpConversation-time"
    }, flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6___default()(new Date(msg.created_at))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ConversationPage', ConversationPage);

/***/ },

/***/ "./src/forum/components/CoursePlayerPage.tsx"
/*!***************************************************!*\
  !*** ./src/forum/components/CoursePlayerPage.tsx ***!
  \***************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CoursePlayerPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");








/**
 * Player do curso. Cada aula só libera a próxima depois de concluída; a
 * conclusão exige tempo real de reprodução (heartbeats monotônicos), e o
 * comprador recebe um código único que digita para abrir a próxima aula.
 *
 * Suporta vídeo self-hosted (<video>), YouTube e Vimeo com rastreio real
 * de progresso; outros embeds caem num rastreio best-effort por relógio.
 */
class CoursePlayerPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "courseId", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "course", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "currentIndex", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "unlockInputs", {});
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "unlocking", {});
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "copied", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
    /* rastreio de reprodução */
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "position", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "lastSent", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "heartbeatTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "wallClockTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "ytPlayer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "vimeoPlayer", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MpCoursePlayer-body';
    this.courseId = Number(m.route.param('id'));
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.courses.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_5__.loginGuard)()) return;
    this.load();
  }
  onremove() {
    this.teardownPlayer();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.courses.' + k, vars);
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      var _this$course$lessons, _this$course;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', "/marketplace/courses/".concat(this.courseId));
      this.course = r.data;
      const firstUnlocked = ((_this$course$lessons = (_this$course = this.course) == null ? void 0 : _this$course.lessons) != null ? _this$course$lessons : []).findIndex(l => l.unlocked);
      this.currentIndex = firstUnlocked >= 0 ? firstUnlocked : 0;
    } catch (e) {
      var _e$response;
      this.course = null;
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  currentLesson() {
    var _this$course$lessons$;
    if (!this.course) return null;
    return (_this$course$lessons$ = this.course.lessons[this.currentIndex]) != null ? _this$course$lessons$ : null;
  }
  selectLesson(index) {
    var _this$course2;
    const lesson = (_this$course2 = this.course) == null ? void 0 : _this$course2.lessons[index];
    if (!lesson || !lesson.unlocked) return;
    this.teardownPlayer();
    this.currentIndex = index;
    this.position = 0;
    this.lastSent = 0;
    m.redraw();
  }
  async unlock(lesson) {
    const code = (this.unlockInputs[lesson.id] || '').trim();
    if (!code) return;
    this.unlocking[lesson.id] = true;
    m.redraw();
    try {
      var _this$course$lessons2, _this$course3;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/courses/".concat(this.courseId, "/lessons/").concat(lesson.id, "/unlock"), {
        code
      });
      this.unlockInputs[lesson.id] = '';
      await this.load();
      const idx = ((_this$course$lessons2 = (_this$course3 = this.course) == null ? void 0 : _this$course3.lessons) != null ? _this$course$lessons2 : []).findIndex(l => l.id === lesson.id);
      if (idx >= 0) this.selectLesson(idx);
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('code_invalid'));
    } finally {
      this.unlocking[lesson.id] = false;
      m.redraw();
    }
  }
  copyCode(code) {
    try {
      navigator.clipboard.writeText(code);
      this.copied = true;
      m.redraw();
      setTimeout(() => {
        this.copied = false;
        m.redraw();
      }, 1600);
    } catch (_unused) {
      /* clipboard pode falhar por permissão — código fica visível para cópia manual */
    }
  }

  /* ---- rastreio de progresso ---- */

  heartbeatInterval() {
    var _this$course4;
    return Math.max(1, ((_this$course4 = this.course) == null ? void 0 : _this$course4.heartbeat_interval) || 10);
  }
  async sendHeartbeat(lesson, position, force) {
    if (force === void 0) {
      force = false;
    }
    const now = Date.now() / 1000;
    if (!force && now - this.lastSent < this.heartbeatInterval()) return;
    this.lastSent = now;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/courses/".concat(this.courseId, "/lessons/").concat(lesson.id, "/progress"), {
        position: Math.round(position)
      });
      const data = r == null ? void 0 : r.data;
      if (data != null && data.completed) {
        var _this$course5;
        const cur = (_this$course5 = this.course) == null ? void 0 : _this$course5.lessons.find(l => l.id === lesson.id);
        if (cur && !cur.completed) {
          var _this$course6;
          cur.completed = true;
          cur.unlock_code = data.unlock_code;
          const next = (_this$course6 = this.course) == null ? void 0 : _this$course6.lessons.find(l => l.position > cur.position);
          if (next) next.unlocked = true;
          m.redraw();
        }
      }
    } catch (_unused2) {
      /* heartbeat falho não interrompe a reprodução; tenta no próximo tick */
    }
  }
  teardownPlayer() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.wallClockTimer) {
      clearInterval(this.wallClockTimer);
      this.wallClockTimer = null;
    }
    if (this.ytPlayer && typeof this.ytPlayer.destroy === 'function') {
      try {
        this.ytPlayer.destroy();
      } catch (_unused3) {
        /* player já removido */
      }
    }
    this.ytPlayer = null;
    this.vimeoPlayer = null;
  }
  detectProvider(url) {
    if (/youtube\.com|youtu\.be/.test(url)) return 'youtube';
    if (/vimeo\.com/.test(url)) return 'vimeo';
    return 'other';
  }
  youtubeId(url) {
    const m1 = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
    return m1 ? m1[1] : null;
  }
  vimeoId(url) {
    const m1 = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return m1 ? m1[1] : null;
  }
  loadScript(src) {
    return new Promise(resolve => {
      if (document.querySelector("script[src=\"".concat(src, "\"]"))) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      document.head.appendChild(s);
    });
  }
  setupUploadPlayer(el, lesson) {
    el.addEventListener('timeupdate', () => {
      this.position = el.currentTime;
      this.sendHeartbeat(lesson, this.position);
    });
    // Heartbeat forçado no fim — garante que a posição final (último
    // segundo) chegue ao servidor para liberar o código.
    el.addEventListener('ended', () => {
      this.sendHeartbeat(lesson, el.duration || el.currentTime, true);
    });
  }
  async setupYouTube(containerId, lesson) {
    const vid = lesson.video_url ? this.youtubeId(lesson.video_url) : null;
    if (!vid) return;
    await this.loadScript('https://www.youtube.com/iframe_api');
    const ready = () => new Promise(resolve => {
      if (window.YT && window.YT.Player) return resolve();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        resolve();
      };
    });
    await ready();
    this.ytPlayer = new window.YT.Player(containerId, {
      videoId: vid,
      playerVars: {
        rel: 0,
        modestbranding: 1
      },
      events: {
        onReady: () => {
          this.heartbeatTimer = setInterval(() => {
            try {
              var _this$ytPlayer$getCur, _this$ytPlayer, _this$ytPlayer$getCur2, _this$ytPlayer2, _this$ytPlayer2$getPl;
              const cur = (_this$ytPlayer$getCur = (_this$ytPlayer = this.ytPlayer) == null || (_this$ytPlayer$getCur2 = _this$ytPlayer.getCurrentTime) == null ? void 0 : _this$ytPlayer$getCur2.call(_this$ytPlayer)) != null ? _this$ytPlayer$getCur : 0;
              const state = (_this$ytPlayer2 = this.ytPlayer) == null || (_this$ytPlayer2$getPl = _this$ytPlayer2.getPlayerState) == null ? void 0 : _this$ytPlayer2$getPl.call(_this$ytPlayer2);
              /* 1 = playing */
              if (state === 1) {
                this.position = cur;
                this.sendHeartbeat(lesson, cur);
              }
            } catch (_unused4) {
              /* player ainda inicializando */
            }
          }, 1000);
        },
        onStateChange: e => {
          /* 0 = ENDED → heartbeat forçado com a duração (último segundo). */
          if ((e == null ? void 0 : e.data) === 0) {
            try {
              var _this$ytPlayer$getDur, _this$ytPlayer3, _this$ytPlayer3$getDu;
              const dur = (_this$ytPlayer$getDur = (_this$ytPlayer3 = this.ytPlayer) == null || (_this$ytPlayer3$getDu = _this$ytPlayer3.getDuration) == null ? void 0 : _this$ytPlayer3$getDu.call(_this$ytPlayer3)) != null ? _this$ytPlayer$getDur : lesson.duration_seconds;
              this.sendHeartbeat(lesson, dur, true);
            } catch (_unused5) {
              /* ignore */
            }
          }
        }
      }
    });
  }
  async setupVimeo(el, lesson) {
    await this.loadScript('https://player.vimeo.com/api/player.js');
    if (!window.Vimeo) return;
    this.vimeoPlayer = new window.Vimeo.Player(el);
    this.vimeoPlayer.on('timeupdate', data => {
      var _data$seconds;
      this.position = (_data$seconds = data == null ? void 0 : data.seconds) != null ? _data$seconds : 0;
      this.sendHeartbeat(lesson, this.position);
    });
    this.vimeoPlayer.on('ended', data => {
      var _data$duration;
      this.sendHeartbeat(lesson, (_data$duration = data == null ? void 0 : data.duration) != null ? _data$duration : lesson.duration_seconds, true);
    });
  }
  setupWallClock(lesson) {
    /* fallback best-effort: conta segundos com a aba visível */
    this.wallClockTimer = setInterval(() => {
      if (document.hidden) return;
      this.position += 1;
      this.sendHeartbeat(lesson, this.position);
    }, 1000);
  }
  view() {
    if (!(0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.coursesEnabled)()) return (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.renderCoursesUnavailable)();
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_5__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
    }
    if (this.loading) {
      return m("div", {
        className: "MarketplacePage MpCoursePlayer"
      }, m("div", {
        className: "container"
      }, m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_7__["default"], {
        variant: "detail"
      })));
    }
    if (this.error || !this.course) {
      return m("div", {
        className: "MarketplacePage MpCoursePlayer"
      }, m("div", {
        className: "container"
      }, m("div", {
        className: "MpCoursePlayer-error"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), m("p", null, this.error === 'permission_denied' ? this.t('no_access') : this.t('load_error')), m("a", {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses'),
        config: m.route.link,
        className: "MpBtn MpBtn--primary"
      }, this.t('back_to_courses')))));
    }
    const lesson = this.currentLesson();
    const total = this.course.lessons.length;
    const done = this.course.lessons.filter(l => l.completed).length;
    const pct = total > 0 ? Math.round(done / total * 100) : 0;
    const totalDur = this.course.lessons.reduce((s, l) => s + (l.duration_seconds || 0), 0);
    return m("div", {
      className: "MarketplacePage MpCoursePlayer"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("div", {
      className: "container"
    }, m("div", {
      className: "MpCoursePlayer-banner"
    }, m("div", {
      className: "MpCoursePlayer-breadcrumbs"
    }, m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses'),
      config: m.route.link
    }, this.t('title')), m("i", {
      className: "fas fa-chevron-right"
    }), m("span", {
      className: "is-current"
    }, this.course.title)), m("div", {
      className: "MpCoursePlayer-bannerRow"
    }, m("div", null, m("h1", {
      className: "MpCoursePlayer-title"
    }, this.course.title), m("div", {
      className: "MpCoursePlayer-meta"
    }, m("span", null, m("i", {
      className: "fas fa-play-circle"
    }), " ", this.t('lessons_n', {
      count: total
    })), totalDur > 0 && m("span", null, m("i", {
      className: "fas fa-clock"
    }), " ", this.fmtDur(totalDur)), m("span", null, m("i", {
      className: "fas fa-circle-check"
    }), " ", this.t('progress_n', {
      percent: pct
    })))), m("div", {
      className: "MpCoursePlayer-bannerActions"
    }, m("span", {
      className: "MpCoursePlayer-enrolled"
    }, m("i", {
      className: "fas fa-circle-check"
    }), " ", this.t('enrolled'))))), m("div", {
      className: "MpCoursePlayer-workspace"
    }, m("div", {
      className: "MpCoursePlayer-left"
    }, lesson ? this.renderLesson(lesson) : m("p", null, this.t('no_lessons'))), m("aside", {
      className: "MpCoursePlayer-right"
    }, this.renderLessonList()))));
  }
  renderLessonList() {
    if (!this.course) return null;
    const total = this.course.lessons.length;
    const done = this.course.lessons.filter(l => l.completed).length;
    const pct = total > 0 ? Math.round(done / total * 100) : 0;
    return m("div", {
      className: "MpCoursePlayer-panel"
    }, m("h3", {
      className: "MpCoursePlayer-panelTitle"
    }, m("i", {
      className: "fas fa-list-check"
    }), " ", this.t('course_content')), m("div", {
      className: "MpCoursePlayer-progressRow"
    }, this.t('lessons_done', {
      done,
      total
    }), " \xB7 ", this.t('progress_n', {
      percent: pct
    }), m("div", {
      className: "MpCoursePlayer-progressBar"
    }, m("span", {
      style: {
        width: pct + '%'
      }
    }))), m("div", {
      className: "MpCoursePlayer-syllabus"
    }, this.course.lessons.map((l, i) => m("button", {
      type: "button",
      key: l.id,
      className: 'MpCoursePlayer-lessonRow' + (i === this.currentIndex ? ' is-active' : '') + (l.completed ? ' is-completed' : '') + (l.unlocked ? ' is-unlocked' : ' is-locked'),
      disabled: !l.unlocked,
      onclick: () => this.selectLesson(i)
    }, m("span", {
      className: "MpCoursePlayer-lessonLeft"
    }, m("span", {
      className: "MpCoursePlayer-lessonNum"
    }, l.completed ? m("i", {
      className: "fas fa-check"
    }) : i === this.currentIndex ? m("i", {
      className: "fas fa-play"
    }) : !l.unlocked ? m("i", {
      className: "fas fa-lock"
    }) : i + 1), m("span", {
      className: "MpCoursePlayer-lessonInfo"
    }, m("span", {
      className: "MpCoursePlayer-lessonName"
    }, l.title), l.duration_seconds > 0 && m("span", {
      className: "MpCoursePlayer-lessonDur"
    }, this.fmtDur(l.duration_seconds)))), i === this.currentIndex ? m("span", {
      className: "MpCoursePlayer-playingTag"
    }, this.t('watching')) : !l.unlocked ? m("i", {
      className: "fas fa-lock MpCoursePlayer-lockMini"
    }) : l.is_preview ? m("span", {
      className: "MpCoursePlayer-previewTag"
    }, this.t('preview')) : null))));
  }
  fmtDur(seconds) {
    const s = Math.max(0, Math.round(seconds));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    return h + 'h ' + String(m % 60).padStart(2, '0');
  }
  renderLesson(lesson) {
    var _this$course$lessons$2, _this$course7;
    if (!lesson.unlocked) {
      return this.renderLocked(lesson);
    }
    const total = (_this$course$lessons$2 = (_this$course7 = this.course) == null ? void 0 : _this$course7.lessons.length) != null ? _this$course$lessons$2 : 0;
    return m("div", {
      className: "MpCoursePlayer-lesson",
      key: 'lesson-' + lesson.id
    }, m("div", {
      className: "MpCoursePlayer-video"
    }, this.renderPlayer(lesson)), m("div", {
      className: "MpCoursePlayer-overviewCard"
    }, m("span", {
      className: "MpCoursePlayer-lessonEyebrow"
    }, this.t('lesson_n_of_m', {
      n: this.currentIndex + 1,
      total
    }), lesson.duration_seconds > 0 && ' · ' + this.fmtDur(lesson.duration_seconds)), m("h2", null, lesson.title), lesson.description && m("p", {
      className: "MpCoursePlayer-about"
    }, lesson.description), lesson.completed && lesson.unlock_code && this.renderUnlockCode(lesson)));
  }
  renderPlayer(lesson) {
    if (lesson.source === 'upload') {
      if (!lesson.video_url) return m("div", {
        className: "MpCoursePlayer-noVideo"
      }, this.t('video_not_ready'));
      return m("video", {
        controls: true,
        controlsList: "nodownload",
        src: lesson.video_url,
        oncreate: vnode => this.setupUploadPlayer(vnode.dom, lesson)
      });
    }

    /* embed */
    if (!lesson.video_url) return m("div", {
      className: "MpCoursePlayer-noVideo"
    }, this.t('video_not_ready'));
    const provider = this.detectProvider(lesson.video_url);
    if (provider === 'youtube') {
      const containerId = 'mp-yt-' + lesson.id;
      return m("div", {
        id: containerId,
        className: "MpCoursePlayer-embed",
        oncreate: () => this.setupYouTube(containerId, lesson)
      });
    }
    if (provider === 'vimeo') {
      const vid = this.vimeoId(lesson.video_url);
      return m("iframe", {
        className: "MpCoursePlayer-embed",
        src: 'https://player.vimeo.com/video/' + vid,
        allow: "autoplay; fullscreen; picture-in-picture",
        allowfullscreen: true,
        oncreate: vnode => this.setupVimeo(vnode.dom, lesson)
      });
    }
    return m("iframe", {
      className: "MpCoursePlayer-embed",
      src: lesson.video_url,
      allowfullscreen: true,
      oncreate: () => this.setupWallClock(lesson)
    });
  }
  renderUnlockCode(lesson) {
    return m("div", {
      className: "MpCoursePlayer-codeBox"
    }, m("i", {
      className: "fas fa-key"
    }), m("div", null, m("strong", null, this.t('unlock_code_label')), m("code", {
      className: "MpCoursePlayer-code"
    }, lesson.unlock_code), m("small", null, this.t('unlock_code_hint'))), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost",
      onclick: () => this.copyCode(lesson.unlock_code)
    }, m("i", {
      className: this.copied ? 'fas fa-check' : 'fas fa-copy'
    }), " ", this.copied ? this.t('copied') : this.t('copy_code')));
  }
  renderLocked(lesson) {
    return m("div", {
      className: "MpCoursePlayer-locked"
    }, m("i", {
      className: "fas fa-lock MpCoursePlayer-lockIcon"
    }), m("h2", null, lesson.title), m("p", null, this.t('locked_hint')), m("div", {
      className: "MpCoursePlayer-unlockForm"
    }, m("input", {
      type: "text",
      className: "FormControl",
      placeholder: this.t('unlock_prompt'),
      value: this.unlockInputs[lesson.id] || '',
      oninput: e => this.unlockInputs[lesson.id] = e.target.value
    }), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary",
      disabled: this.unlocking[lesson.id] || !(this.unlockInputs[lesson.id] || '').trim(),
      onclick: () => this.unlock(lesson)
    }, this.unlocking[lesson.id] ? this.t('unlocking') : this.t('unlock_button'))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CoursePlayerPage', CoursePlayerPage);

/***/ },

/***/ "./src/forum/components/CoursesStorePage.tsx"
/*!***************************************************!*\
  !*** ./src/forum/components/CoursesStorePage.tsx ***!
  \***************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CoursesStorePage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");









/**
 * Vitrine de cursos — reaproveita os MESMOS componentes/efeitos da loja
 * (classes .MpShop) para ficar idêntica visualmente, só filtrando cursos.
 */
class CoursesStorePage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "products", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "searchTimer", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MarketplaceShopPage MpShop-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.course_store.title')));
    this.load();
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      var _r$data;
      const qs = this.search.trim() ? '?search=' + encodeURIComponent(this.search.trim()) : '';
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/courses-store' + qs);
      this.products = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      var _e$response;
      this.products = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.course_store.' + k, vars);
  }
  onSearch(v) {
    this.search = v;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 300);
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  view() {
    if (!(0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.coursesEnabled)()) return (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.renderCoursesUnavailable)();
    return m("div", {
      className: "MarketplacePage MpCoursesPage"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("div", {
      className: "MpShop"
    }, this.renderHero(), m("section", {
      className: "MpShop-section"
    }, m("div", {
      className: "MpShop-toolbar"
    }, m("div", {
      className: "MpShop-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder'),
      value: this.search,
      oninput: e => this.onSearch(e.target.value)
    }))), this.loading ? m("div", {
      className: "MpCourseCard-grid"
    }, [0, 1, 2].map(i => m("div", {
      className: "MpCourseCard MpCourseCard--skeleton",
      key: i
    }))) : this.error ? m("div", {
      className: "MpShop-empty MpEmpty"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("p", null, this.t('load_error'))) : this.products.length === 0 ? m("div", {
      className: "MpShop-empty MpEmpty"
    }, m("i", {
      className: "fas fa-graduation-cap"
    }), m("p", null, this.t('empty'))) : m("div", {
      className: "MpCourseCard-grid"
    }, this.products.map(p => this.renderCard(p))))));
  }
  renderHero() {
    const total = this.products.length;
    const lessons = this.products.reduce((s, p) => s + (p.lesson_count || 0), 0);
    const free = this.products.filter(p => p.price <= 0).length;
    const stats = [[total, this.t('stat_courses')], [lessons, this.t('stat_lessons')], [free, this.t('stat_free')]];
    return m("header", {
      className: "MpCoursesHero"
    }, m("div", {
      className: "MpCoursesHero-head"
    }, m("h1", {
      className: "MpCoursesHero-title"
    }, this.t('hero_lead'), " ", m("span", {
      className: "MpCoursesHero-accent"
    }, this.t('hero_highlight'))), m("p", {
      className: "MpCoursesHero-sub"
    }, this.t('subtitle'))), !this.loading && total > 0 && m("div", {
      className: "MpCoursesHero-stats"
    }, stats.map(_ref => {
      let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 2),
        n = _ref2[0],
        label = _ref2[1];
      return m("div", {
        className: "MpCoursesHero-stat",
        key: label
      }, m("strong", null, n), m("small", null, label));
    })));
  }
  renderCard(p) {
    const color = this.colorFor(p.name);
    const isFree = p.price <= 0;
    const owned = !!p.already_owned;
    const href = owned && p.course_id ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.course', {
      id: p.course_id
    }) : (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_8__.productUrl)(p);
    const cover = p.image ? "url(/assets/marketplace/".concat(p.image, ") center / cover") : "linear-gradient(135deg, ".concat(color, ", ").concat(color, "b3)");
    const badge = owned ? this.t('owned') || 'Adquirido' : isFree ? this.t('free') || 'Grátis' : this.t('first_free') || '1ª aula grátis';
    return m("a", {
      href: href,
      config: m.route.link,
      className: "MpCourseCard",
      key: p.id
    }, m("div", {
      className: "MpCourseCard-cover",
      style: {
        background: cover
      }
    }, !p.image && m("i", {
      className: "fas fa-graduation-cap MpCourseCard-coverIcon"
    }), m("span", {
      className: 'MpCourseCard-badge' + (owned ? ' is-owned' : isFree ? ' is-free' : '')
    }, badge), m("span", {
      className: "MpCourseCard-lessons"
    }, m("i", {
      className: "fas fa-play-circle"
    }), " ", this.t('lessons_n', {
      count: p.lesson_count
    }))), m("div", {
      className: "MpCourseCard-body"
    }, m("h3", {
      className: "MpCourseCard-title"
    }, p.name), p.description && p.description.trim() !== '' && m("p", {
      className: "MpCourseCard-desc"
    }, p.description), m("div", {
      className: "MpCourseCard-foot"
    }, m("span", {
      className: "MpCourseCard-price"
    }, isFree ? this.t('free') || 'Grátis' : (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(p.price)), m("span", {
      className: "MpCourseCard-cta"
    }, owned ? this.t('continue') : this.t('view'), " ", m("i", {
      className: "fas fa-arrow-right"
    })))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/CoursesStorePage', CoursesStorePage);

/***/ },

/***/ "./src/forum/components/DiscoverView.tsx"
/*!***********************************************!*\
  !*** ./src/forum/components/DiscoverView.tsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ DiscoverView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");
/* harmony import */ var _common_utils_cartPulse__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/cartPulse */ "./src/common/utils/cartPulse.ts");
/* harmony import */ var _common_utils_cartAddFeedback__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/cartAddFeedback */ "./src/common/utils/cartAddFeedback.ts");
/* harmony import */ var _MpSortDropdown__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./MpSortDropdown */ "./src/forum/components/MpSortDropdown.tsx");









/**
 * Discover — lista de extensões no estilo "marketplace de premiums".
 * Grid de cards modernos com ícone tintado, preço como botão outline,
 * stats no rodapé e "Ver detalhes" azul. Load more central.
 */
class DiscoverView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "products", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "bundles", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "categories", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "sort", 'newest');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "selectedCategory", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "tags", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "selectedTag", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "hasMore", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loadingMore", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "perPage", 24);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "offset", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "cartUnsub", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "addingBundleId", null);
  }
  oninit() {
    this.loadCategories();
    this.loadTags();
    this.loadBundles();
    this.fetch(true);
    this.cartUnsub = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_3__.cartStore.subscribe(() => m.redraw());
    _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_3__.cartStore.load().catch(e => console.warn('[marketplace discover cart load]', e));
  }
  async loadBundles() {
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/bundles');
      this.bundles = (_r$data = r.data) != null ? _r$data : [];
      m.redraw();
    } catch (_unused) {
      /* silent */
    }
  }
  async addBundle(bundle) {
    if (this.addingBundleId) return;
    this.addingBundleId = bundle.id;
    m.redraw();
    try {
      await _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_3__.cartStore.addBundle(bundle.id);
      _common_utils_cartAddFeedback__WEBPACK_IMPORTED_MODULE_7__.cartAddFeedback.success(null);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('bundle_added') || "Bundle \"".concat(bundle.name, "\" adicionado ao carrinho"));
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('bundle_add_error') || 'Erro ao adicionar bundle');
    } finally {
      this.addingBundleId = null;
      m.redraw();
    }
  }
  onremove() {
    var _this$cartUnsub;
    (_this$cartUnsub = this.cartUnsub) == null || _this$cartUnsub.call(this);
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.discover.' + k, vars);
  }
  async loadCategories() {
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/categories');
      this.categories = (_r$data2 = r.data) != null ? _r$data2 : [];
      m.redraw();
    } catch (_unused2) {
      /* silent */
    }
  }
  async loadTags() {
    try {
      var _r$data3;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/tags');
      this.tags = (_r$data3 = r.data) != null ? _r$data3 : [];
      m.redraw();
    } catch (_unused3) {
      /* silent */
    }
  }
  toggleTag(slug) {
    this.selectedTag = this.selectedTag === slug ? null : slug;
    this.fetch(true);
  }
  renderTagFacet() {
    if (!this.tags.length) return null;
    return m("div", {
      className: "MpShop-tags"
    }, this.tags.map(t => m("button", {
      type: "button",
      key: t.slug,
      className: 'MpTagChip' + (this.selectedTag === t.slug ? ' is-active' : ''),
      onclick: () => this.toggleTag(t.slug)
    }, t.name, " ", m("span", {
      className: "MpTagChip-count"
    }, t.count))));
  }
  async fetch(reset) {
    if (reset === void 0) {
      reset = false;
    }
    if (reset) {
      this.offset = 0;
      this.loading = true;
      this.products = [];
    } else {
      this.loadingMore = true;
    }
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.selectedCategory) params.set('category', String(this.selectedCategory));
    if (this.selectedTag) params.set('tag', this.selectedTag);
    // NÃO força type=digital — o backend já esconde physical se a setting estiver off,
    // então deixamos `digital` + `service` aparecerem juntos no Discover.
    params.set('sort', this.sort);
    params.set('limit', String(this.perPage));
    params.set('offset', String(this.offset));
    try {
      var _r$data4;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/products?' + params.toString());
      const items = (_r$data4 = r.data) != null ? _r$data4 : [];
      this.products = reset ? items : this.products.concat(items);
      this.hasMore = items.length >= this.perPage;
      this.offset += items.length;
    } catch (_unused4) {
      /* silent */
    } finally {
      this.loading = false;
      this.loadingMore = false;
      m.redraw();
    }
  }
  debouncedSearch() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.fetch(true), 300);
  }
  view() {
    return m("div", {
      className: "MpShop"
    }, this.renderHeader(), this.renderSection());
  }

  // Card de bundle no MESMO formato visual que MpShop-card (produto),
  // mantendo consistência da loja. Diferencia via chip "Pacote" + chip
  // "−X%" quando há economia. Card é um <a> que abre /bundle/:slug.
  renderBundleCard(b) {
    const savings = b.products_total - b.price;
    const pct = b.products_total > 0 ? Math.round(savings / b.products_total * 100) : 0;
    const color = this.colorFor(b.name);
    return m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.bundle', {
        slug: b.slug
      }),
      config: m.route.link,
      className: "MpShop-card MpShop-card--bundle",
      key: b.id
    }, m("div", {
      className: "MpShop-cardHead"
    }, m("div", {
      className: "MpShop-cardIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, b.image ? m("img", {
      src: "/assets/marketplace/".concat(b.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: "fas fa-boxes"
    })), m("div", {
      className: "MpShop-cardMain"
    }, m("h3", {
      className: "MpShop-cardTitle"
    }, b.name), m("div", {
      className: "MpShop-cardChips"
    }, m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-boxes"
    }), " ", this.t('bundle_chip') || 'Pacote'), savings > 0 && m("span", {
      className: "MpChip MpChip--save"
    }, m("i", {
      className: "fas fa-tag"
    }), " \u2212", pct, "%"), m("span", {
      className: "MpChip"
    }, m("i", {
      className: "fas fa-cubes"
    }), " ", b.products.length), savings > 0 && m("span", {
      className: "MpChip MpChip--list",
      title: this.t('bundle_list_price') || 'Preço de lista'
    }, m("s", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(b.products_total))))), m("div", {
      className: "MpShop-priceBtn"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(b.price))), m("p", {
      className: "MpShop-cardDesc"
    }, b.description || this.t('bundle_default_desc') || 'Pacote com vários produtos juntos.'), m("div", {
      className: "MpShop-cardFoot"
    }, m("span", {
      className: "MpShop-cardCategory"
    }, b.products.slice(0, 3).map(p => p.name).join(' · '), b.products.length > 3 && " +".concat(b.products.length - 3)), m("span", {
      className: "MpShop-cardDetails"
    }, this.t('details') || 'Ver detalhes', " ", m("i", {
      className: "fas fa-chevron-right"
    }))));
  }
  renderHeader() {
    return m("header", {
      className: "MpShop-header"
    }, m("h1", null, this.t('title')));
  }
  renderSection() {
    var _cart$totals$count, _cart$totals;
    // Total de itens (soma de quantidades, não só linhas)
    const cart = _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_3__.cartStore.get();
    const totalInCart = (_cart$totals$count = (_cart$totals = cart.totals) == null ? void 0 : _cart$totals.count) != null ? _cart$totals$count : cart.items.reduce((sum, it) => sum + (it.quantity || 0), 0);
    return m("section", {
      className: "MpShop-section"
    }, m("div", {
      className: "MpShop-toolbar"
    }, m("div", {
      className: "MpShop-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        this.debouncedSearch();
      }
    })), this.renderSortButton(), m("a", Object.assign({
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.cart'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary MpShop-cartBtn"
    }, (0,_common_utils_cartPulse__WEBPACK_IMPORTED_MODULE_6__.cartPulse)()), m("i", {
      className: "fas fa-shopping-cart"
    }), " ", this.t('cart'), " (", totalInCart, ")")), this.renderTagFacet(), this.loading ? this.renderSkeleton() : this.products.length === 0 && this.bundles.length === 0 ? this.renderEmpty() : m('[', null, m("div", {
      className: "MpShop-grid"
    }, this.bundles.map(b => this.renderBundleCard(b)), this.products.map(p => this.renderCard(p))), this.hasMore && m("div", {
      className: "MpShop-loadMoreWrap"
    }, m("button", {
      type: "button",
      className: "MpBtn MpBtn--outline",
      disabled: this.loadingMore,
      onclick: () => this.fetch(false)
    }, this.loadingMore ? m("i", {
      className: "fas fa-circle-notch fa-spin"
    }) : m('[', null, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('load_more') || 'Carregar mais')))));
  }
  renderSortButton() {
    // Mantemos o mapa de labels aqui (e não dentro do componente) porque ele
    // depende do translator do app + dos fallbacks específicos da loja.
    const sortOptions = [{
      key: 'newest',
      label: this.t('sort_newest') || 'Mais recentes'
    }, {
      key: 'trending',
      label: this.t('sort_trending') || 'Em alta'
    }, {
      key: 'price_asc',
      label: this.t('sort_price_asc') || 'Menor preço'
    }, {
      key: 'price_desc',
      label: this.t('sort_price_desc') || 'Maior preço'
    }, {
      key: 'name',
      label: this.t('sort_name') || 'Nome'
    }];
    return m(_MpSortDropdown__WEBPACK_IMPORTED_MODULE_8__["default"], {
      options: sortOptions,
      currentKey: this.sort,
      onChange: k => {
        this.sort = k;
        this.fetch(true);
      }
    });
  }
  renderCard(p) {
    var _p$category;
    const color = this.colorFor(p.name);
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    const isFree = !!p.is_open_source;
    // Backend (ListProductsController) já devolve already_owned por produto
    // — uma flag booleana que cobre tanto subscriptions ativas quanto OrderItems
    // pagos do usuário logado. Físicos sempre re-compráveis (não considerados).
    // Pool unique_per_buyer também é re-comprável por design (cada compra
    // entrega um arquivo novo do pool), então NUNCA mostramos badge owned.
    const owned = !!p.already_owned && p.type !== 'physical' && !p.unique_per_buyer;
    const onSale = !!p.on_sale && p.sale_price != null;
    const priceLabel = isFree ? this.t('free') || 'Grátis' : (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(onSale ? p.sale_price : p.price);
    return m("a", {
      href: (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_5__.productUrl)(p),
      config: m.route.link,
      className: "MpShop-card",
      key: p.id
    }, m("div", {
      className: "MpShop-cardHead"
    }, m("div", {
      className: "MpShop-cardIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: this.iconFor(p)
    })), m("div", {
      className: "MpShop-cardMain"
    }, m("h3", {
      className: "MpShop-cardTitle"
    }, p.name), this.renderCardChips(p)), !isFree && p.price_yearly && Number(p.price_yearly) > 0 ? m("div", {
      className: "MpShop-priceBtn MpShop-priceBtn--dual"
    }, m("div", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(p.price), m("small", null, "/", this.t('per_month_short') || 'mês')), m("div", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(p.price_yearly), m("small", null, "/", this.t('per_year_short') || 'ano'))) : m("div", {
      className: 'MpShop-priceBtn' + (onSale ? ' MpShop-priceBtn--sale' : '')
    }, onSale && m("s", {
      className: "MpShop-priceWas"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(p.price)), priceLabel, isRecurring && !isFree && m("small", null, "/", p.billing_cycle === 'yearly' ? this.t('per_year_short') || 'ano' : this.t('per_month_short') || 'mês')), owned && m("span", {
      className: "MpShop-ownedBadge",
      "data-tooltip": flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.product.already_owned'),
      "aria-label": flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.product.already_owned')
    }, m("i", {
      className: "fas fa-check-circle"
    }))), p.description && p.description.trim() !== '' ? m("p", {
      className: "MpShop-cardDesc"
    }, p.description) : m("p", {
      className: "MpShop-cardDesc MpShop-cardDesc--muted"
    }, this.fallbackDesc(p)), m("div", {
      className: "MpShop-cardFoot"
    }, p.seller ? this.renderSellerTag(p.seller) : m("span", {
      className: "MpShop-cardCategory"
    }, ((_p$category = p.category) == null ? void 0 : _p$category.name) || (p.package_name ? p.package_name : '')), m("span", {
      className: "MpShop-cardDetails"
    }, this.t('details') || 'Ver detalhes', " ", m("i", {
      className: "fas fa-chevron-right"
    }))));
  }
  renderSellerTag(seller) {
    return m("span", {
      className: "MpShop-cardSeller",
      role: "link",
      title: this.t('by_seller', {
        name: seller.store_name
      }) || seller.store_name,
      onclick: e => {
        e.preventDefault();
        e.stopPropagation();
        if (seller.username) m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.user_seller', {
          username: seller.username
        }));
      }
    }, m("i", {
      className: "fas fa-store"
    }), " ", seller.store_name, seller.rating > 0 && m("span", {
      className: "MpShop-cardSeller-rating"
    }, m("i", {
      className: "fas fa-star"
    }), " ", seller.rating.toFixed(1)));
  }
  renderCardChips(p) {
    // Ordem FIXA: billing (mensal/anual) → service → composer → oss → rating.
    // Garante que a mesma coluna do card sempre mostra a mesma info entre produtos.
    const chips = [];
    if (p.featured) {
      chips.push({
        icon: 'fas fa-star',
        label: this.t('staff_pick') || 'Staff pick',
        cls: 'MpChip--featured'
      });
    }

    // Se o produto oferece os dois ciclos (price_yearly preenchido), mostra
    // "Mensal × Anual" pra deixar claro que o cliente escolhe — em vez do
    // valor fixo do billing_cycle padrão.
    const hasDual = p.price_yearly != null && Number(p.price_yearly) > 0 && (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly');
    if (hasDual) {
      chips.push({
        icon: 'fas fa-sync-alt',
        label: this.t('monthly_or_yearly') || 'Mensal × Anual',
        cls: 'MpChip--sub'
      });
    } else if (p.billing_cycle === 'monthly') {
      chips.push({
        icon: 'fas fa-sync-alt',
        label: this.t('monthly') || 'Mensal',
        cls: 'MpChip--sub'
      });
    } else if (p.billing_cycle === 'yearly') {
      chips.push({
        icon: 'fas fa-sync-alt',
        label: this.t('yearly') || 'Anual',
        cls: 'MpChip--sub'
      });
    }
    if (p.is_book) chips.push({
      icon: 'fas fa-book',
      label: this.t('book_chip') || 'Livro',
      cls: 'MpChip--ot'
    });
    if (p.type === 'service') chips.push({
      icon: 'fas fa-concierge-bell',
      label: this.t('service') || 'Serviço',
      cls: 'MpChip--ot'
    });
    if (p.package_name) chips.push({
      icon: 'fab fa-php',
      label: 'Composer',
      cls: 'MpChip--ot'
    });
    if (p.is_open_source) chips.push({
      icon: 'fas fa-code',
      label: this.t('oss') || 'Open source',
      cls: 'MpChip--sub'
    });
    // Pool unique_per_buyer: mostra "X restantes" quando o pool está
    // limitado/baixo. Inspira urgência (efeito "últimas unidades") sem
    // poluir cards com pool grande.
    if (p.unique_per_buyer) {
      var _p$pool_available;
      const left = Number((_p$pool_available = p.pool_available) != null ? _p$pool_available : 0);
      // Strings vivem em forum.shop.* (compartilhadas com ProductPage),
      // por isso path completo aqui — o t() da DiscoverView prefixa com
      // forum.discover.* e devolveria a key bruta.
      const label = left > 0 ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.shop.pool_left', {
        count: left
      }) || "".concat(left, " restantes") : flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.shop.pool_sold_out') || 'Esgotado';
      chips.push({
        icon: 'fas fa-ticket-alt',
        label,
        cls: 'MpChip--pool'
      });
    }
    if (p.rating > 0) chips.push({
      icon: 'fas fa-star',
      label: Number(p.rating).toFixed(1)
    });
    if (chips.length === 0) return null;
    return m("div", {
      className: "MpShop-cardChips"
    }, chips.slice(0, 3).map((c, i) => m("span", {
      key: i,
      className: 'MpChip ' + (c.cls || '')
    }, m("i", {
      className: c.icon
    }), " ", c.label)));
  }
  renderEmpty() {
    return m("div", {
      className: "MpShop-empty"
    }, m("i", {
      className: "fas fa-search"
    }), m("p", null, this.t('empty') || 'Nenhum produto encontrado.'));
  }
  renderSkeleton() {
    return m("div", {
      className: "MpShop-grid"
    }, [0, 1, 2, 3, 4, 5].map(i => m("div", {
      key: String(i),
      className: "MpShop-cardSkel"
    }, m("div", {
      className: "MpShop-skelHead"
    }, m("div", {
      className: "MpShop-skelAvatar shimmer"
    }), m("div", {
      className: "MpShop-skelBody"
    }, m("div", {
      className: "MpShop-skelLine MpShop-skelLine--lg shimmer"
    }), m("div", {
      className: "MpShop-skelLine MpShop-skelLine--sm shimmer"
    }))), m("div", {
      className: "MpShop-skelLine MpShop-skelLine--full shimmer"
    }), m("div", {
      className: "MpShop-skelLine MpShop-skelLine--md shimmer"
    }))));
  }

  /**
   * Descritor curto por tipo quando o produto não tem descrição — evita o card
   * com corpo vazio (mantém altura uniforme com conteúdo útil em vez de vão).
   */
  fallbackDesc(p) {
    if (p.is_book) return this.t('book_chip') || 'Livro digital';
    if (p.type === 'service') return this.t('service') || 'Serviço';
    if (p.package_name) return this.t('composer_desc') || 'Extensão / pacote Composer';
    if (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') return this.t('subscription_desc') || 'Assinatura';
    return this.t('digital_desc') || 'Produto digital';
  }
  iconFor(p) {
    var _p$category$slug, _p$category2;
    if (p.package_name) return 'fab fa-php';
    const slug = (_p$category$slug = (_p$category2 = p.category) == null ? void 0 : _p$category2.slug) != null ? _p$category$slug : '';
    if (slug.includes('theme')) return 'fas fa-palette';
    if (slug.includes('language')) return 'fas fa-language';
    return 'fas fa-cloud-download-alt';
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/DiscoverView', DiscoverView);

/***/ },

/***/ "./src/forum/components/DownloadsPage.tsx"
/*!************************************************!*\
  !*** ./src/forum/components/DownloadsPage.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ DownloadsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");







class DownloadsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "items", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpDownloads-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.downloads.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__.loginGuard)()) return;
    this.load();
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/my/downloads');
      this.items = ((_r$data = r.data) != null ? _r$data : []).filter(it => it.product_type === 'digital');
    } catch (e) {
      var _e$response;
      this.items = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.downloads.' + k, vars);
  }
  formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  filtered() {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.items;
    return this.items.filter(it => {
      var _it$order_reference;
      return it.product_name.toLowerCase().includes(q) || ((_it$order_reference = it.order_reference) != null ? _it$order_reference : '').toLowerCase().includes(q);
    });
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    return m("div", {
      className: "MpDownloads"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("header", {
      className: "MpDownloads-header"
    }, m("div", {
      className: "MpDownloads-headerTitle"
    }, m("h1", null, this.t('title')), m("span", {
      className: "MpDownloads-count"
    }, this.items.length, " ", this.t('items') || 'itens'))), m("section", {
      className: "MpDownloads-section"
    }, m("div", {
      className: "MpDownloads-toolbar"
    }, m("div", {
      className: "MpDownloads-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        m.redraw();
      }
    })), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary MpDownloads-shopBtn"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja')), this.loading ? this.renderSkeleton() : this.error ? this.renderError() : list.length === 0 ? this.renderEmpty() : m("div", {
      className: "MpDownloads-grid"
    }, list.map(it => this.renderCard(it)))));
  }
  renderCard(it) {
    const limit = Number(it.download_limit) || 0;
    const used = Number(it.download_count) || 0;
    const pct = limit > 0 ? Math.min(100, used / limit * 100) : 0;
    const color = this.colorFor(it.product_name);
    const date = it.purchased_at || it.created_at;
    return m("div", {
      className: "MpDownloads-card",
      key: it.id
    }, m("div", {
      className: "MpDownloads-cardHead"
    }, m("div", {
      className: "MpDownloads-cardIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, it.product_image ? m("img", {
      src: "/assets/marketplace/".concat(it.product_image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: "fas fa-file-archive"
    })), m("div", {
      className: "MpDownloads-cardMain"
    }, m("h3", {
      className: "MpDownloads-cardTitle"
    }, it.product_name), m("div", {
      className: "MpDownloads-cardChips"
    }, it.version && m("span", {
      className: "MpChip"
    }, m("i", {
      className: "fas fa-code-branch"
    }), " ", it.version), m("span", {
      className: "MpChip"
    }, m("i", {
      className: "fas fa-receipt"
    }), " ", it.order_reference))), it.can_download ? it.is_pool ?
    // Pool: vai pra TicketPage (com QR code), não download direto
    m("a", {
      className: "MpBtn MpBtn--info MpBtn--small",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/my/ticket/' + it.id,
      onclick: e => {
        e.preventDefault();
        m.route.set('/my/ticket/' + it.id);
      },
      title: this.t('view_ticket') || 'Abrir ingresso'
    }, m("i", {
      className: "fas fa-ticket-alt"
    }), " ", this.t('view_ticket') || 'Abrir ingresso') : m("a", {
      className: "MpBtn MpBtn--info MpBtn--small",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + '/marketplace/download/' + it.id,
      target: "_blank",
      rel: "noopener",
      title: this.t('download')
    }, m("i", {
      className: "fas fa-download"
    }), " ", this.t('download') || 'Baixar') : m("span", {
      className: "MpBadge MpBadge--disabled"
    }, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('exhausted') || 'Limite atingido')), m("div", {
      className: "MpDownloads-counter"
    }, limit === 0 ? m("span", {
      className: "MpDownloads-counterText"
    }, m("i", {
      className: "fas fa-infinity"
    }), " ", this.t('unlimited') || 'Downloads ilimitados', " \xB7 ", used, " ", this.t('downloads') || 'downloads') : m('[', null, m("span", {
      className: "MpDownloads-counterText"
    }, m("strong", null, used), "/", limit, " ", this.t('downloads') || 'downloads'), m("div", {
      className: "MpDownloads-progress"
    }, m("span", {
      style: {
        width: pct + '%'
      }
    })))), m("div", {
      className: "MpDownloads-cardFoot"
    }, m("span", {
      className: "MpDownloads-cardFootText"
    }, m("i", {
      className: "far fa-calendar"
    }), " ", this.t('purchased_on', {
      date: this.formatDate(date)
    }) || "Comprado em ".concat(this.formatDate(date)))));
  }
  renderSkeleton() {
    return m("div", {
      className: "MpDownloads-grid"
    }, [0, 1, 2].map(i => m("div", {
      key: String(i),
      className: "MpDownloads-cardSkel"
    }, m("div", {
      className: "MpDownloads-skelAvatar shimmer"
    }), m("div", {
      className: "MpDownloads-skelBody"
    }, m("div", {
      className: "MpDownloads-skelLine MpDownloads-skelLine--lg shimmer"
    }), m("div", {
      className: "MpDownloads-skelLine MpDownloads-skelLine--sm shimmer"
    }), m("div", {
      className: "MpDownloads-skelLine MpDownloads-skelLine--md shimmer"
    })))));
  }
  renderError() {
    return m("div", {
      className: "MpDownloads-empty"
    }, m("i", {
      className: "fas fa-exclamation-triangle",
      style: {
        color: 'var(--mp-danger)'
      }
    }), m("p", null, this.t('load_error', {
      fallback: 'Falha ao carregar seus downloads.'
    })), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary",
      onclick: () => {
        this._loadStarted = false;
        this.load();
      }
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('retry', {
      fallback: 'Tentar novamente'
    })));
  }
  renderEmpty() {
    return m("div", {
      className: "MpDownloads-empty"
    }, m("i", {
      className: "fas fa-cloud-download-alt"
    }), m("p", null, this.t('empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja'));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/DownloadsPage', DownloadsPage);

/***/ },

/***/ "./src/forum/components/GiftCardsPage.tsx"
/*!************************************************!*\
  !*** ./src/forum/components/GiftCardsPage.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ GiftCardsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");










/**
 * "Gift cards": compra de um vale-presente (valor + destinatario) que sai por
 * uma Stripe Session dedicada, e a lista dos que o usuario ja comprou (status
 * e saldo).
 */
class GiftCardsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "cards", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "buying", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "form", {
      amount: '',
      recipient_email: '',
      recipient_name: '',
      message: ''
    });
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__.loginGuard)()) return;
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.gift_cards.' + k, vars);
  }
  enabled() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_giftcards_enabled') !== false;
  }
  allowCustom() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_giftcard_allow_custom') !== false;
  }
  presets() {
    const raw = flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_giftcard_presets');
    return Array.isArray(raw) ? raw.map(x => Number(x)).filter(n => n > 0) : [];
  }
  pageTitle() {
    return String(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_giftcard_page_title') || '').trim() || flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('title'));
  }
  pageDesc() {
    return String(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_giftcard_page_desc') || '').trim() || flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('buy_hint'));
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_7__.api)('GET', '/marketplace/gift-cards/mine');
      this.cards = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.cards = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async buy() {
    const amount = parseFloat(this.form.amount || '0');
    if (!amount || amount <= 0 || this.buying) return;
    this.buying = true;
    try {
      var _r$data$stripe_url, _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_7__.api)('POST', '/marketplace/gift-cards/purchase', {
        amount,
        recipient_email: this.form.recipient_email.trim() || null,
        recipient_name: this.form.recipient_name.trim() || null,
        message: this.form.message.trim() || null
      });
      const url = String((_r$data$stripe_url = (_r$data2 = r.data) == null ? void 0 : _r$data2.stripe_url) != null ? _r$data$stripe_url : '');
      if (url && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(url)) {
        window.location.href = url;
        return;
      }
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'buy_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('errors.' + code));
    } finally {
      this.buying = false;
      m.redraw();
    }
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpGiftCards"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.pageTitle()))), m("section", {
      className: "MpAccount-section"
    }, this.enabled() ? this.renderForm() : m("p", {
      className: "MpWishlist-empty"
    }, this.t('unavailable')), m("h3", {
      className: "MpGiftCards-listTitle"
    }, this.t('mine_title')), this.loading ? m("div", {
      className: "MpWishlist-loading"
    }, m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), null)) : this.cards.length === 0 ? m("p", {
      className: "MpWishlist-empty"
    }, this.t('mine_empty')) : m("div", {
      className: "MpGiftCards-list"
    }, this.cards.map(c => this.renderCard(c)))));
  }
  renderForm() {
    const f = this.form;
    const presets = this.presets();
    const selected = parseFloat(f.amount || '0');
    return m("div", {
      className: "MpGiftCards-buy"
    }, m("p", {
      className: "MpGiftCards-hint"
    }, this.pageDesc()), presets.length > 0 && m("div", {
      className: "MpGiftCards-presets"
    }, presets.map(amt => m("button", {
      type: "button",
      key: amt,
      className: 'MpGiftCards-preset' + (selected === amt ? ' is-active' : ''),
      onclick: () => f.amount = String(amt)
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(amt)))), m("div", {
      className: "MpGiftCards-buyRow"
    }, this.allowCustom() && m("label", null, this.t('field_amount'), m("input", {
      className: "FormControl",
      type: "number",
      min: "1",
      step: "0.01",
      value: f.amount,
      oninput: e => f.amount = e.target.value
    })), m("label", null, this.t('field_recipient_email'), m("input", {
      className: "FormControl",
      type: "email",
      placeholder: "opcional",
      value: f.recipient_email,
      oninput: e => f.recipient_email = e.target.value
    })), m("label", null, this.t('field_recipient_name'), m("input", {
      className: "FormControl",
      value: f.recipient_name,
      placeholder: "opcional",
      oninput: e => f.recipient_name = e.target.value
    }))), m("label", {
      className: "MpGiftCards-msgLabel"
    }, this.t('field_message'), m("textarea", {
      className: "FormControl",
      rows: 2,
      maxlength: 500,
      value: f.message,
      oninput: e => f.message = e.target.value
    })), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-gift",
      loading: this.buying,
      disabled: !(parseFloat(f.amount) > 0),
      onclick: () => this.buy()
    }, this.t('buy')));
  }
  renderCard(c) {
    var _c$code;
    return m("div", {
      className: 'MpGiftCards-card is-' + c.status,
      key: c.id
    }, m("div", {
      className: "MpGiftCards-cardTop"
    }, m("code", {
      className: "MpGiftCards-code"
    }, (_c$code = c.code) != null ? _c$code : this.t('status_' + c.status)), m("span", {
      className: 'MpGiftCards-status is-' + c.status
    }, this.t('status_' + c.status))), m("div", {
      className: "MpGiftCards-cardBody"
    }, m("span", {
      className: "MpGiftCards-balance"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(c.balance)), m("small", null, this.t('of'), " ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(c.initial_amount))), c.recipient_email && m("div", {
      className: "MpGiftCards-recipient"
    }, this.t('sent_to', {
      email: c.recipient_email
    })));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/GiftCardsPage', GiftCardsPage);

/***/ },

/***/ "./src/forum/components/InviteClaimPage.tsx"
/*!**************************************************!*\
  !*** ./src/forum/components/InviteClaimPage.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ InviteClaimPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");









/**
 * /invite/marketplace/:token
 *
 * Preview do convite + botão Aceitar. Estados:
 *  - guest: pede login antes do claim (link salvo p/ retornar)
 *  - available: mostra produto + botão "Aceitar convite"
 *  - already_claimed: avisa e linka direto pro produto
 *  - expired/exhausted/revoked: mostra erro amigável (sem botão)
 *  - 404: redireciona pro shop com alert
 */
class InviteClaimPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "invite", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "claiming", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notFound", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpInvitePage-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.invite.title')) || 'Convite');
    this.load();
  }
  async load() {
    const token = m.route.param('token');
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_7__.api)('GET', "/marketplace/invites/".concat(encodeURIComponent(token)));
      this.invite = r.data;
    } catch (e) {
      if ((e == null ? void 0 : e.status) === 404) {
        this.notFound = true;
      }
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.invite.' + k, vars);
  }
  view() {
    return m("div", {
      className: "container MpInvitePage"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("div", {
      className: "MpInvitePage-card"
    }, this.loading ? m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_4__["default"], {
      variant: "detail"
    }) : this.renderContent()));
  }
  renderContent() {
    if (this.notFound) {
      return m("div", {
        className: "MpInvitePage-state MpInvitePage-state--error"
      }, m("i", {
        className: "fas fa-times-circle"
      }), m("h2", null, this.t('not_found_title') || 'Convite inválido'), m("p", null, this.t('not_found_desc') || 'Esse link não existe ou foi removido. Verifique com quem te enviou.'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button Button--primary",
        onclick: () => m.route.set('/')
      }, this.t('back_home') || 'Voltar à página inicial'));
    }
    if (!this.invite) return null;
    const product = this.invite.product;
    const status = this.invite.status;
    const alreadyClaimed = !!this.invite.already_claimed;
    return m("div", {
      className: "MpInvitePage-content"
    }, m("div", {
      className: "MpInvitePage-product"
    }, product.image ? m("img", {
      src: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/assets/marketplace/' + product.image,
      alt: product.name
    }) : m("div", {
      className: "MpInvitePage-productPlaceholder"
    }, m("i", {
      className: "fas fa-cube"
    })), m("div", null, m("span", {
      className: "MarketplaceBadge MarketplaceBadge--private"
    }, m("i", {
      className: "fas fa-lock"
    }), " ", this.t('private_label') || 'Extensão privada'), this.invite.is_comp && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--available",
      style: {
        marginLeft: 6
      }
    }, m("i", {
      className: "fas fa-gift"
    }), " ", this.t('comp_badge') || 'Presente'), (this.invite.trial_days || 0) > 0 && !this.invite.is_comp && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--available",
      style: {
        marginLeft: 6
      }
    }, m("i", {
      className: "fas fa-clock"
    }), ' ', this.t('trial_badge', {
      days: this.invite.trial_days
    }) || "Trial ".concat(this.invite.trial_days, " dias")), m("h1", null, product.name), product.package_name && m("code", {
      className: "MpInvitePage-package"
    }, product.package_name), product.description && m("p", {
      className: "MpInvitePage-desc"
    }, String(product.description).slice(0, 280), String(product.description).length > 280 ? '…' : ''), !product.is_free && !this.invite.is_comp && (this.invite.trial_days || 0) === 0 && m("div", {
      className: "MpInvitePage-price"
    }, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(product.price)), product.is_subscription && m("small", null, "/", product.billing_cycle === 'yearly' ? 'ano' : 'mês')))), m("div", {
      className: "MpInvitePage-actions"
    }, this.renderState(status, alreadyClaimed, product)));
  }
  renderState(status, alreadyClaimed, product) {
    if (alreadyClaimed) {
      return m('[', null, m("p", {
        className: "MpInvitePage-msg MpInvitePage-msg--info"
      }, m("i", {
        className: "fas fa-check-circle"
      }), this.t('already_claimed') || 'Você já tem acesso a esta extensão.'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button Button--primary",
        onclick: () => this.safeNavigate(product.url)
      }, m("i", {
        className: "fas fa-arrow-right"
      }), " ", this.t('go_to_product') || 'Ir para a extensão'));
    }
    if (status === 'expired') {
      return this.renderError(this.t('expired_title') || 'Convite expirado', this.t('expired_desc') || 'A janela de validade deste convite já passou.');
    }
    if (status === 'exhausted') {
      return this.renderError(this.t('exhausted_title') || 'Convite esgotado', this.t('exhausted_desc') || 'Esse convite já foi usado o número máximo de vezes.');
    }
    if (status === 'revoked') {
      return this.renderError(this.t('revoked_title') || 'Convite revogado', this.t('revoked_desc') || 'Esse convite foi revogado pelo administrador.');
    }

    // available
    const isGuest = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user == null;
    if (isGuest) {
      return m('[', null, m("p", {
        className: "MpInvitePage-msg"
      }, this.t('login_required') || 'Faça login ou crie uma conta para aceitar este convite.'), m("div", {
        className: "MpInvitePage-buttonRow"
      }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button Button--primary",
        onclick: () => flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/LogInModal'))
      }, m("i", {
        className: "fas fa-sign-in-alt"
      }), " ", this.t('login') || 'Entrar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button",
        onclick: () => flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/SignUpModal'))
      }, m("i", {
        className: "fas fa-user-plus"
      }), " ", this.t('signup') || 'Criar conta')));
    }

    // Mensagem ramifica conforme as flags do invite + preço:
    //   - comp:        presentear (Order $0 vitalícia)
    //   - trial_days:  Order $0 com licença que expira em N dias
    //   - free:        produto gratuito (Order $0 normal)
    //   - paid:        permissão pra comprar (sem Order ainda)
    const isComp = !!this.invite.is_comp;
    const trial = (this.invite.trial_days || 0) > 0;
    const isFree = !!product.is_free;
    let explainKey;
    let acceptKey;
    let fallbackExplain;
    let fallbackAccept;
    if (isComp) {
      explainKey = 'accept_explain_comp';
      acceptKey = 'accept_comp';
      fallbackExplain = 'Você foi presenteado com esta extensão. Ao aceitar, ela é liberada gratuitamente para você - sem cobrança.';
      fallbackAccept = 'Aceitar presente';
    } else if (trial) {
      const days = this.invite.trial_days;
      explainKey = 'accept_explain_trial';
      acceptKey = 'accept_trial';
      fallbackExplain = "Voc\xEA ganhou ".concat(days, " dia(s) de teste gratuito desta extens\xE3o. Ap\xF3s o per\xEDodo, ser\xE1 necess\xE1rio comprar para continuar usando.");
      fallbackAccept = "Iniciar teste de ".concat(days, " dia(s)");
    } else if (isFree) {
      explainKey = 'accept_explain_free';
      acceptKey = 'accept_free';
      fallbackExplain = 'Ao aceitar, você ganha acesso à extensão imediatamente - uma licença será criada para você sem custo.';
      fallbackAccept = 'Aceitar convite';
    } else {
      explainKey = 'accept_explain_paid';
      acceptKey = 'accept_paid';
      fallbackExplain = 'Você foi convidado a adquirir esta extensão privada. Ao aceitar, você desbloqueia o acesso para concluir a compra pelo fluxo normal.';
      fallbackAccept = 'Aceitar e ir para o checkout';
    }
    return m('[', null, m("p", {
      className: "MpInvitePage-msg"
    }, this.t(explainKey, {
      days: this.invite.trial_days
    }) || fallbackExplain), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary Button--block",
      loading: this.claiming,
      onclick: () => this.claim()
    }, m("i", {
      className: isComp ? 'fas fa-gift' : trial ? 'fas fa-clock' : 'fas fa-check'
    }), ' ', this.t(acceptKey, {
      days: this.invite.trial_days
    }) || fallbackAccept));
  }
  renderError(title, desc) {
    return m("div", {
      className: "MpInvitePage-state MpInvitePage-state--error"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("h2", null, title), m("p", null, desc));
  }

  // Bloqueia `javascript:`/`data:` vindo da API: backend hoje constrói URLs
  // same-origin via Config::url(), mas o sink window.location.href executaria
  // qualquer scheme. Se algo escapar do invariante, cai pro home.
  safeNavigate(url) {
    let baseOrigin = window.location.origin;
    try {
      const base = new URL(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') || window.location.origin);
      baseOrigin = base.origin;
      const target = new URL(String(url != null ? url : ''), base);
      if ((target.protocol === 'http:' || target.protocol === 'https:') && target.origin === base.origin) {
        window.location.href = target.href;
        return;
      }
    } catch (_unused) {}
    window.location.href = baseOrigin + '/';
  }
  async claim() {
    if (this.claiming) return;
    this.claiming = true;
    try {
      const token = m.route.param('token');
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_7__.api)('POST', "/marketplace/invites/".concat(encodeURIComponent(token), "/claim"));
      const mode = r.data.mode;
      let msg;
      if (r.data.duplicate) {
        msg = (r.data.already_purchased ? this.t('claimed_already_purchased') : this.t('claimed_duplicate')) || 'Você já tinha acesso - abrindo a extensão.';
      } else if (mode === 'comp') {
        msg = this.t('claimed_comp') || 'Presente recebido! Acesso vitalício liberado.';
      } else if (mode === 'trial') {
        msg = this.t('claimed_trial') || 'Trial iniciado! Aproveite o período de teste.';
      } else if (mode === 'paid') {
        msg = this.t('claimed_paid') || 'Convite aceito! Você já pode comprar a extensão.';
      } else {
        msg = this.t('claimed_free') || 'Convite aceito! Acesso liberado.';
      }
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, msg);
      // Hard redirect: garante que SPA recarregue session/orders e o produto
      // já apareça em /my/* e na nav.
      this.safeNavigate(r.data.redirect);
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'claim_failed';
      const msgKey = 'error_' + code;
      const fallback = {
        expired: 'Convite expirado.',
        exhausted: 'Convite esgotado.',
        revoked: 'Convite revogado.',
        not_found: 'Convite não encontrado.',
        product_unavailable: 'Produto indisponível.',
        claim_failed: 'Não foi possível aceitar o convite. Tente novamente.'
      };
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(msgKey) || fallback[code] || fallback.claim_failed);
      // Recarrega o preview pra refletir o estado novo (ex: status virou exhausted)
      this.load();
    } finally {
      this.claiming = false;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/InviteClaimPage', InviteClaimPage);

/***/ },

/***/ "./src/forum/components/MarketplaceMessageNotification.tsx"
/*!*****************************************************************!*\
  !*** ./src/forum/components/MarketplaceMessageNotification.tsx ***!
  \*****************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MarketplaceMessageNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Alerta "nova mensagem no chat de suporte". Leva direto a conversa; o nome de
 * quem enviou vem de content() (data).
 */
class MarketplaceMessageNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-comments';
  }
  href() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.conversation', {
      id: data.conversation_id
    });
  }
  content() {
    var _ref2;
    const data = (_ref2 = this.attrs.notification.content()) != null ? _ref2 : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.new_message', {
      sender: data.sender_name
    });
  }
  excerpt() {
    var _ref3, _data$sender_name;
    const data = (_ref3 = this.attrs.notification.content()) != null ? _ref3 : {};
    return (_data$sender_name = data.sender_name) != null ? _data$sender_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MarketplaceMessageNotification', MarketplaceMessageNotification);

/***/ },

/***/ "./src/forum/components/MpHoverNavItem.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/MpHoverNavItem.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MpHoverNavItem)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__);


/**
 * Item de navegação visualmente idêntico a um LinkButton do Flarum que
 * revela um submenu ao hover. A visibilidade é controlada via JS (classe
 * `is-open`) com delay de 180ms no mouseleave para dar tempo do mouse
 * atravessar o gap trigger→submenu sem fechar no meio do caminho.
 * Controlar via CSS `:hover` puro não funciona porque `display:none`
 * remove o elemento do hit-test e quebra a cadeia de hover.
 */
class MpHoverNavItem extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "open", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "closeTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "openTimer", null);
  }
  view(vnode) {
    const _vnode$attrs = vnode.attrs,
      href = _vnode$attrs.href,
      icon = _vnode$attrs.icon,
      label = _vnode$attrs.label,
      subItems = _vnode$attrs.subItems;
    const active = this.isActiveLink(href) || subItems.some(s => this.isActiveLink(s.href));
    const cls = ['MpHoverNavItem'];
    if (active) cls.push('is-active');
    if (this.open) cls.push('is-open');
    return m("div", {
      className: cls.join(' '),
      onmouseenter: () => this.show(),
      onmouseleave: () => this.scheduleHide()
    }, m("a", {
      className: "LinkButton hasIcon MpHoverNavItem-trigger",
      href: href,
      config: m.route.link,
      onfocus: () => this.show(),
      onblur: () => this.scheduleHide()
    }, m("i", {
      "aria-hidden": "true",
      className: 'icon ' + icon + ' Button-icon'
    }), m("span", {
      className: "Button-label"
    }, m("span", {
      className: "Button-labelText"
    }, label))), m("ul", {
      className: "MpHoverNavItem-submenu",
      role: "menu",
      onmouseenter: () => this.show(),
      onmouseleave: () => this.scheduleHide()
    }, subItems.map(it => m("li", {
      key: it.href,
      role: "none"
    }, m("a", {
      role: "menuitem",
      className: "LinkButton hasIcon",
      href: it.href,
      config: m.route.link,
      onclick: e => {
        var _it$onclick;
        this.hideNow();
        (_it$onclick = it.onclick) == null || _it$onclick.call(it, e);
      }
    }, m("i", {
      "aria-hidden": "true",
      className: 'icon ' + it.icon + ' Button-icon'
    }), m("span", {
      className: "Button-label"
    }, m("span", {
      className: "Button-labelText"
    }, it.label)))))));
  }
  show() {
    // Cancela qualquer fechamento pendente.
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    if (this.open) return;
    // Delay de abertura: ignora passes rápidos do mouse pelo botão
    // (movimento "de passagem" não deve abrir o submenu — só hovers
    // intencionais com >=90ms de permanência).
    if (this.openTimer) return;
    this.openTimer = setTimeout(() => {
      this.openTimer = null;
      this.open = true;
      m.redraw();
    }, 90);
  }
  scheduleHide() {
    // Se o usuário saiu antes do delay de abrir terminar, simplesmente
    // cancela o open pendente — nada foi aberto, nada para fechar.
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    if (this.closeTimer) clearTimeout(this.closeTimer);
    // Delay generoso: dá tempo do mouse atravessar o gap até o submenu
    // ou voltar pro trigger (especialmente útil quando o usuário move
    // o mouse de baixo pra cima — o cursor passa pela área do submenu).
    this.closeTimer = setTimeout(() => this.hideNow(), 320);
  }
  hideNow() {
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    if (this.open) {
      this.open = false;
      m.redraw();
    }
  }
  onremove() {
    if (this.openTimer) clearTimeout(this.openTimer);
    if (this.closeTimer) clearTimeout(this.closeTimer);
  }
  isActiveLink(href) {
    try {
      var _m$route$get, _m$route;
      const current = ((_m$route$get = (_m$route = m.route).get) == null ? void 0 : _m$route$get.call(_m$route)) || window.location.pathname;
      if (!current) return false;
      const clean = current.split('?')[0];
      const target = href.split('?')[0];
      return clean === target;
    } catch (_unused) {
      return false;
    }
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpHoverNavItem', MpHoverNavItem);

/***/ },

/***/ "./src/forum/components/MpNavHelper.tsx"
/*!**********************************************!*\
  !*** ./src/forum/components/MpNavHelper.tsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   MpNavHelper: () => (/* binding */ MpNavHelper),
/* harmony export */   coursesEnabled: () => (/* binding */ coursesEnabled),
/* harmony export */   renderCoursesUnavailable: () => (/* binding */ renderCoursesUnavailable)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/IndexSidebar */ "flarum/forum/components/IndexSidebar");
/* harmony import */ var flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_1__);


/**
 * Wrapper que entrega o padrão de nav mobile usado pelas páginas do
 * tema Avocado: em desktop fica escondido, em mobile escapa via CSS
 * do Avocado (position:absolute) pro header — é o que aciona o
 * `App-titleControl` (SelectDropdown) na barra superior do celular.
 *
 * SEM o tema Avocado o helper não tem como "escapar" — o nav fica em
 * fluxo normal e empurra o conteúdo da página inteira pra baixo. Por
 * isso retornamos null nesse caso. Detecção é feita via `app.extensions`,
 * com fallback pra classe `avocado-theme` que o próprio tema adiciona
 * em <html> no boot.
 *
 * Uso: `{MpNavHelper()}` no topo de cada Page do marketplace.
 */
function MpNavHelper() {
  if (!isAvocadoActive()) return null;
  return m("div", {
    className: "AvocadoNav-helper MpNav-helper"
  }, m((flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_1___default()), null));
}

/**
 * Tela de "não encontrado" para páginas de curso quando o módulo está
 * desativado no admin (`marketplace_course_enabled` = false). O backend já
 * responde 404 nos endpoints; aqui evitamos chamar a API e mostramos o
 * equivalente de 404 na SPA, com link de volta à loja.
 */
function renderCoursesUnavailable() {
  const t = k => flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.courses.' + k);
  return m("div", {
    className: "MarketplacePage MpCourses"
  }, MpNavHelper(), m("div", {
    className: "container"
  }, m("div", {
    className: "MpCourses-empty MpEmpty"
  }, m("i", {
    className: "fas fa-graduation-cap"
  }), m("p", null, t('module_disabled') || 'Os cursos não estão disponíveis.'), m("a", {
    href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.shop'),
    config: m.route.link,
    className: "MpBtn MpBtn--primary"
  }, t('go_shop') || 'Ir à loja'))));
}
function coursesEnabled() {
  return !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute('marketplace_course_enabled');
}
function isAvocadoActive() {
  const exts = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().extensions);
  if (exts && (exts['ramon/avocado'] || exts['ramon-avocado'])) return true;
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('avocado-theme')) {
    return true;
  }
  return false;
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpNavHelper', { MpNavHelper: MpNavHelper,renderCoursesUnavailable: renderCoursesUnavailable,coursesEnabled: coursesEnabled, });

/***/ },

/***/ "./src/forum/components/MpProductEmbed.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/MpProductEmbed.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MpProductEmbed)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_safeHref__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/utils/safeHref */ "./src/common/utils/safeHref.ts");
/* harmony import */ var _MpProductEmbedModal__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpProductEmbedModal */ "./src/forum/components/MpProductEmbedModal.tsx");





function resolveType(meta) {
  if (meta.is_pool) return {
    key: 'pool',
    icon: 'fas fa-ticket-alt',
    labelKey: 'pool'
  };
  if (meta.is_composer) return {
    key: 'composer',
    icon: 'fab fa-php',
    labelKey: 'composer'
  };
  if (meta.type === 'service') return {
    key: 'service',
    icon: 'fas fa-concierge-bell',
    labelKey: 'service'
  };
  if (meta.type === 'physical') return {
    key: 'physical',
    icon: 'fas fa-box',
    labelKey: 'physical'
  };
  return {
    key: 'digital',
    icon: 'fas fa-cloud-download-alt',
    labelKey: 'digital'
  };
}
function tt(k) {
  return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.embed.' + k);
}

/**
 * Card embed renderizado no lugar de um link de produto colado num post.
 * Recebe os metadados pré-buscados (cache feito pelo embedScanner).
 *
 * Click abre o modal de detalhes (em vez de nova aba). Ctrl/middle-click
 * preservam o comportamento padrão (abrir nova aba).
 */
class MpProductEmbed {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
  }
  view() {
    var _meta$price, _meta$price2, _meta$price3;
    const meta = this.attrs.meta;
    if (!meta.found) return null;
    const isRecurring = meta.billing_cycle && meta.billing_cycle !== 'one_time';
    const cycleLabel = meta.billing_cycle === 'yearly' ? tt('per_year') : tt('per_month');
    const t = resolveType(meta);
    const typeLabel = tt('types.' + t.labelKey);
    const isFree = meta.is_open_source || ((_meta$price = meta.price) != null ? _meta$price : 0) === 0;
    return m("a", {
      href: (0,_common_utils_safeHref__WEBPACK_IMPORTED_MODULE_3__.safeHref)(meta.url),
      className: "MpEmbed MpEmbed--".concat(t.key),
      target: "_blank",
      rel: "noopener",
      title: meta.name,
      onclick: e => {
        // Ctrl/Cmd/middle-click → comportamento padrão (nova aba)
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
        e.preventDefault();
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_MpProductEmbedModal__WEBPACK_IMPORTED_MODULE_4__["default"], {
          meta
        });
      }
    }, m("div", {
      className: "MpEmbed-thumb"
    }, meta.image_url ? m("img", {
      src: (0,_common_utils_safeHref__WEBPACK_IMPORTED_MODULE_3__.safeHref)(meta.image_url),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: t.icon
    }), m("span", {
      className: "MpEmbed-typeBadge",
      title: typeLabel
    }, m("i", {
      className: t.icon
    }))), m("div", {
      className: "MpEmbed-body"
    }, m("div", {
      className: "MpEmbed-meta"
    }, m("span", {
      className: "MpEmbed-type"
    }, typeLabel), meta.category && m('[', null, m("span", {
      className: "MpEmbed-dot"
    }, "\xB7"), m("span", {
      className: "MpEmbed-cat"
    }, meta.category)), meta.is_open_source && m("span", {
      className: "MpEmbed-tag MpEmbed-tag--free"
    }, m("i", {
      className: "fas fa-code-branch"
    }), " ", tt('oss'))), m("div", {
      className: "MpEmbed-name"
    }, meta.name), meta.description && m("p", {
      className: "MpEmbed-desc"
    }, meta.description), m("div", {
      className: "MpEmbed-foot"
    }, m("span", {
      className: "MpEmbed-price"
    }, isFree ? m("span", {
      className: "MpEmbed-free"
    }, tt('free')) : meta.dual_billing && meta.price_yearly ? m('[', null, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)((_meta$price2 = meta.price) != null ? _meta$price2 : 0)), m("small", null, tt('per_month')), m("span", {
      className: "MpEmbed-dot"
    }, "\xB7"), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)(meta.price_yearly)), m("small", null, tt('per_year'))) : m('[', null, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)((_meta$price3 = meta.price) != null ? _meta$price3 : 0)), isRecurring && m("small", null, cycleLabel))), !!(meta.reviews_count && meta.rating) && m("span", {
      className: "MpEmbed-rating",
      title: "".concat(meta.rating, "/5 (").concat(meta.reviews_count, ")")
    }, m("i", {
      className: "fas fa-star"
    }), " ", meta.rating.toFixed(1)))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpProductEmbed', MpProductEmbed);

/***/ },

/***/ "./src/forum/components/MpProductEmbedModal.tsx"
/*!******************************************************!*\
  !*** ./src/forum/components/MpProductEmbedModal.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MpProductEmbedModal)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_safeHref__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/utils/safeHref */ "./src/common/utils/safeHref.ts");




function resolveType(meta) {
  if (meta.is_pool) return {
    key: 'pool',
    icon: 'fas fa-ticket-alt',
    labelKey: 'pool'
  };
  if (meta.is_composer) return {
    key: 'composer',
    icon: 'fab fa-php',
    labelKey: 'composer'
  };
  if (meta.type === 'service') return {
    key: 'service',
    icon: 'fas fa-concierge-bell',
    labelKey: 'service'
  };
  if (meta.type === 'physical') return {
    key: 'physical',
    icon: 'fas fa-box',
    labelKey: 'physical'
  };
  return {
    key: 'digital',
    icon: 'fas fa-cloud-download-alt',
    labelKey: 'digital'
  };
}
/**
 * Modal exibido ao clicar num card de produto incorporado num post.
 * Mostra detalhes completos sem precisar abrir nova aba.
 */
class MpProductEmbedModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_1___default()) {
  className() {
    const t = resolveType(this.attrs.meta);
    return "Modal--medium MpEmbedModal MpEmbedModal--".concat(t.key);
  }
  title() {
    return this.attrs.meta.name || '';
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.embed.modal.' + k, vars);
  }
  tt(k) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.embed.' + k);
  }
  content() {
    var _meta$price, _meta$price2, _meta$price3;
    const meta = this.attrs.meta;
    const t = resolveType(meta);
    const typeLabel = this.tt('types.' + t.labelKey);
    const desc = meta.description_full || meta.description || '';
    const isFree = meta.is_open_source || ((_meta$price = meta.price) != null ? _meta$price : 0) === 0;
    const hasRating = !!(meta.reviews_count && meta.rating);
    const showDetails = meta.is_composer && meta.package_name || !!meta.billing_cycle;
    return m("div", {
      className: "Modal-body MpEmbedModal-body"
    }, m("div", {
      className: "MpEmbedModal-hero"
    }, m("div", {
      className: "MpEmbedModal-thumb"
    }, meta.image_url ? m("img", {
      src: meta.image_url,
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: t.icon
    })), m("div", {
      className: "MpEmbedModal-heroInfo"
    }, m("div", {
      className: "MpEmbedModal-meta"
    }, m("span", {
      className: "MpEmbedModal-typeChip MpEmbedModal-typeChip--".concat(t.key)
    }, m("i", {
      className: t.icon
    }), " ", typeLabel), meta.category && m("span", {
      className: "MpEmbedModal-cat"
    }, meta.category), meta.is_open_source && m("span", {
      className: "MpEmbedModal-tag MpEmbedModal-tag--free"
    }, m("i", {
      className: "fas fa-code-branch"
    }), " ", this.tt('oss'))), m("div", {
      className: "MpEmbedModal-priceRow"
    }, isFree ? m("span", {
      className: "MpEmbedModal-priceFree"
    }, this.tt('free')) : meta.dual_billing && meta.price_yearly ? m("span", {
      className: "MpEmbedModal-price"
    }, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)((_meta$price2 = meta.price) != null ? _meta$price2 : 0)), m("small", null, this.tt('per_month')), m("span", {
      className: "MpEmbedModal-sep"
    }, "\xB7"), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)(meta.price_yearly)), m("small", null, this.tt('per_year'))) : m("span", {
      className: "MpEmbedModal-price"
    }, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)((_meta$price3 = meta.price) != null ? _meta$price3 : 0)), meta.billing_cycle === 'monthly' && m("small", null, this.tt('per_month')), meta.billing_cycle === 'yearly' && m("small", null, this.tt('per_year'))), hasRating ? m("span", {
      className: "MpEmbedModal-rating"
    }, m("i", {
      className: "fas fa-star"
    }), " ", m("span", null, meta.rating.toFixed(1)), m("small", null, this.t('reviews_count', {
      count: meta.reviews_count
    }))) : m("span", {
      className: "MpEmbedModal-rating MpEmbedModal-rating--empty"
    }, m("i", {
      className: "far fa-star"
    }), " ", this.t('no_reviews'))))), m("div", {
      className: "MpEmbedModal-section"
    }, m("h4", {
      className: "MpEmbedModal-sectionTitle"
    }, this.t('description')), desc ? m("p", {
      className: "MpEmbedModal-desc"
    }, desc) : m("p", {
      className: "MpEmbedModal-desc MpEmbedModal-desc--empty"
    }, this.t('no_description'))), showDetails && m("div", {
      className: "MpEmbedModal-section"
    }, m("h4", {
      className: "MpEmbedModal-sectionTitle"
    }, this.t('details')), m("dl", {
      className: "MpEmbedModal-details"
    }, meta.is_composer && meta.package_name && m("div", {
      className: "MpEmbedModal-detailRow"
    }, m("dt", null, this.t('package')), m("dd", null, m("code", null, meta.package_name))), meta.billing_cycle && m("div", {
      className: "MpEmbedModal-detailRow"
    }, m("dt", null, this.t('billing')), m("dd", null, this.billingLabel())))), m("div", {
      className: "MpEmbedModal-actions"
    }, m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpEmbedModal-close",
      onclick: () => flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().modal.close()
    }, this.t('close')), m("a", {
      href: (0,_common_utils_safeHref__WEBPACK_IMPORTED_MODULE_3__.safeHref)(meta.url),
      className: "MpBtn MpBtn--primary MpEmbedModal-open",
      target: "_blank",
      rel: "noopener noreferrer"
    }, this.t('open'), " ", m("i", {
      className: "fas fa-arrow-right"
    }))));
  }
  billingLabel() {
    const meta = this.attrs.meta;
    if (meta.dual_billing) return this.t('billing_dual');
    if (meta.billing_cycle === 'monthly') return this.t('billing_monthly');
    if (meta.billing_cycle === 'yearly') return this.t('billing_yearly');
    return this.t('billing_one_time');
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpProductEmbedModal', MpProductEmbedModal);

/***/ },

/***/ "./src/forum/components/MpRefundRequestModal.tsx"
/*!*******************************************************!*\
  !*** ./src/forum/components/MpRefundRequestModal.tsx ***!
  \*******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MpRefundRequestModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");




/**
 * Modal aberto a partir de OrderDetailPage. Cliente escreve a razão e
 * confirma — backend cria RefundRequest pendente.
 *
 * Aviso explícito: produto digital geralmente não é reembolsado, então a
 * mensagem deixa claro que é "caso extremo" pra setar expectativa correta.
 */
class MpRefundRequestModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "reason", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "submitting", false);
  }
  className() {
    return 'Modal--small MpRefundRequestModal';
  }
  title() {
    return this.t('title');
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.refund_request.' + k, vars);
  }
  content() {
    const _this$attrs = this.attrs,
      orderItemId = _this$attrs.orderItemId,
      productName = _this$attrs.productName;
    const tooShort = this.reason.trim().length < 10;
    return m("div", {
      className: "Modal-body MpRefundRequestModal-body"
    }, m("div", {
      className: "MpRefundRequestModal-warning"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("div", null, m("strong", null, this.t('warning_title')), m("p", null, this.t('warning_body')))), orderItemId && productName && m("div", {
      className: "MpRefundRequestModal-target"
    }, m("span", {
      className: "MpRefundRequestModal-targetLabel"
    }, this.t('target_item')), m("span", {
      className: "MpRefundRequestModal-targetName"
    }, productName)), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('reason_label')), m("textarea", {
      className: "FormControl",
      rows: "5",
      placeholder: this.t('reason_placeholder'),
      value: this.reason,
      oninput: e => this.reason = e.target.value,
      maxlength: 2000
    }), m("p", {
      className: "helpText"
    }, this.reason.length, "/2000 \u2014 ", this.t('reason_hint'))), m("div", {
      className: "MpRefundRequestModal-actions"
    }, m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost",
      onclick: () => flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.close(),
      disabled: this.submitting
    }, this.t('cancel')), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary",
      onclick: () => this.submit(),
      disabled: this.submitting || tooShort
    }, this.submitting ? m("i", {
      className: "fas fa-spinner fa-spin"
    }) : m('[', null, m("i", {
      className: "fas fa-paper-plane"
    }), " ", this.t('submit')))));
  }
  async submit() {
    if (this.submitting) return;
    if (this.reason.trim().length < 10) return;
    this.submitting = true;
    m.redraw();
    try {
      var _this$attrs$onSubmitt, _this$attrs2;
      const body = {
        reason: this.reason.trim()
      };
      if (this.attrs.orderItemId) body.order_item_id = this.attrs.orderItemId;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('POST', "/marketplace/my/orders/".concat(this.attrs.orderId, "/refund-request"), body);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('submitted'));
      (_this$attrs$onSubmitt = (_this$attrs2 = this.attrs).onSubmitted) == null || _this$attrs$onSubmitt.call(_this$attrs2);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.close();
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'submit_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('error_' + code) || this.t('submit_error'));
      this.submitting = false;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpRefundRequestModal', MpRefundRequestModal);

/***/ },

/***/ "./src/forum/components/MpSkeleton.tsx"
/*!*********************************************!*\
  !*** ./src/forum/components/MpSkeleton.tsx ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MpSkeleton)
/* harmony export */ });
/**
 * Skeleton de carregamento padrão do marketplace (forum). Usa os tokens MP e a
 * animação shimmer (.MpSkel) — substitui o spinner nas páginas em loading,
 * deixando a percepção de carregamento mais suave e consistente com a loja.
 *
 *   <MpSkeleton variant="cards" />   grade de cards (loja, planos)
 *   <MpSkeleton variant="list" />    lista de linhas (pedidos, downloads)
 *   <MpSkeleton variant="detail" />  página de detalhe (produto, pedido)
 */
class MpSkeleton {
  view(vnode) {
    var _vnode$attrs$count;
    const variant = vnode.attrs.variant || 'list';
    const count = (_vnode$attrs$count = vnode.attrs.count) != null ? _vnode$attrs$count : variant === 'cards' ? 6 : variant === 'list' ? 5 : 1;
    if (variant === 'cards') {
      return m("div", {
        className: "MpShop-grid MpSkel-cards"
      }, Array.from({
        length: count
      }).map((_, i) => m("div", {
        className: "MpShop-card MpShop-card--skeleton",
        key: i
      }, m("div", {
        className: "MpSkel-cardHead"
      }, m("div", {
        className: "MpSkel MpSkel--avatar"
      }), m("div", {
        className: "MpSkel-cardHeadText"
      }, m("div", {
        className: "MpSkel MpSkel--title"
      }), m("div", {
        className: "MpSkel MpSkel--line MpSkel--short"
      }))), m("div", {
        className: "MpSkel MpSkel--line"
      }), m("div", {
        className: "MpSkel MpSkel--line MpSkel--short"
      }))));
    }
    if (variant === 'detail') {
      return m("div", {
        className: "MpSkel-detail"
      }, m("div", {
        className: "MpSkel MpSkel--hero"
      }), m("div", {
        className: "MpSkel MpSkel--title"
      }), m("div", {
        className: "MpSkel MpSkel--line"
      }), m("div", {
        className: "MpSkel MpSkel--line"
      }), m("div", {
        className: "MpSkel MpSkel--line MpSkel--short"
      }));
    }
    return m("div", {
      className: "MpSkel-list"
    }, Array.from({
      length: count
    }).map((_, i) => m("div", {
      className: "MpSkel-row",
      key: i
    }, m("div", {
      className: "MpSkel MpSkel--avatar"
    }), m("div", {
      className: "MpSkel-rowText"
    }, m("div", {
      className: "MpSkel MpSkel--line"
    }), m("div", {
      className: "MpSkel MpSkel--line MpSkel--short"
    })))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpSkeleton', MpSkeleton);

/***/ },

/***/ "./src/forum/components/MpSortDropdown.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/MpSortDropdown.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MpSortDropdown)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__);


/**
 * Dropdown de ordenação visualmente alinhado ao tema Avocado:
 * trigger pill com chevron, painel suspenso com check no item ativo,
 * close-on-outside-click. Não depende do avocado estar instalado —
 * copiamos a estrutura e estilizamos via classes MpShop-sort* nas
 * tokens do design system do marketplace.
 */
class MpSortDropdown extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "open", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "rootEl", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "outsideHandler", null);
  }
  oncreate(vnode) {
    super.oncreate(vnode);
    this.rootEl = vnode.dom;
    this.outsideHandler = e => {
      if (!this.open) return;
      if (this.rootEl && !this.rootEl.contains(e.target)) {
        this.open = false;
        m.redraw();
      }
    };
    document.addEventListener('mousedown', this.outsideHandler);
  }
  onremove(vnode) {
    super.onremove(vnode);
    if (this.outsideHandler) {
      document.removeEventListener('mousedown', this.outsideHandler);
      this.outsideHandler = null;
    }
  }
  view() {
    var _current$label;
    const _this$attrs = this.attrs,
      options = _this$attrs.options,
      currentKey = _this$attrs.currentKey,
      onChange = _this$attrs.onChange,
      minWidth = _this$attrs.minWidth;
    const current = options.find(o => o.key === currentKey) || options[0];
    const label = (_current$label = current == null ? void 0 : current.label) != null ? _current$label : currentKey;
    return m("div", {
      className: "MpShop-sortWrap"
    }, m("button", {
      type: "button",
      className: "MpShop-sortTrigger".concat(this.open ? ' is-open' : ''),
      onclick: () => {
        this.open = !this.open;
        m.redraw();
      },
      "aria-haspopup": "listbox",
      "aria-expanded": this.open
    }, label, m("i", {
      className: "fas fa-chevron-".concat(this.open ? 'up' : 'down'),
      "aria-hidden": "true"
    })), this.open && m("div", {
      className: "MpShop-sortDropdown",
      role: "listbox",
      style: minWidth ? {
        minWidth: "".concat(minWidth, "px")
      } : undefined
    }, options.map(option => {
      const isActive = currentKey === option.key;
      return m("button", {
        type: "button",
        key: option.key,
        role: "option",
        "aria-selected": isActive,
        className: "MpShop-sortOption".concat(isActive ? ' is-active' : ''),
        onclick: () => {
          this.open = false;
          onChange(option.key);
        }
      }, m("span", {
        className: "MpShop-sortOption-check"
      }, isActive && m("i", {
        className: "fas fa-check",
        "aria-hidden": "true"
      })), option.label);
    })));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MpSortDropdown', MpSortDropdown);

/***/ },

/***/ "./src/forum/components/MyCouponsPage.tsx"
/*!************************************************!*\
  !*** ./src/forum/components/MyCouponsPage.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyCouponsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");











/**
 * "Meus cupons": o vendedor cria cupons de desconto que incidem só nos itens da
 * própria loja e cujo custo ele mesmo absorve no repasse. Form inline simples
 * (código, tipo, valor, limite de usos, ativo) + lista com exclusão.
 */
class MyCouponsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "hasStore", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "coupons", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.loginGuard)()) return;
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.seller_coupons.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data, _r$meta;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', '/marketplace/my/coupons');
      this.coupons = (_r$data = r.data) != null ? _r$data : [];
      this.hasStore = !!((_r$meta = r.meta) != null && _r$meta.has_store);
    } catch (e) {
      this.coupons = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  newDraft() {
    return {
      id: null,
      code: '',
      discount_type: 'percent',
      discount_value: '',
      max_redemptions: '0',
      active: true
    };
  }
  editDraft(c) {
    return {
      id: c.id,
      code: c.code,
      discount_type: c.discount_type,
      discount_value: String(c.discount_value),
      max_redemptions: String(c.max_redemptions),
      active: c.active
    };
  }
  async save() {
    if (!this.draft) return;
    const d = this.draft;
    const payload = {
      code: d.code.trim().toUpperCase(),
      discount_type: d.discount_type,
      discount_value: parseFloat(d.discount_value || '0'),
      max_redemptions: parseInt(d.max_redemptions || '0', 10),
      active: d.active
    };
    this.saving = true;
    try {
      if (d.id) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('PATCH', "/marketplace/my/coupons/".concat(d.id), payload);
      } else {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/my/coupons', payload);
      }
      this.draft = null;
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'save_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('errors.' + code));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  async remove(c) {
    if (!confirm(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('confirm_delete', {
      code: c.code
    })))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('DELETE', "/marketplace/my/coupons/".concat(c.id));
      await this.load();
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('errors.save_failed'));
    }
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpCoupons"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_7__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title'))), m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.store'),
      icon: "fas fa-arrow-left"
    }, this.t('back_to_store'))), m("section", {
      className: "MpAccount-section"
    }, this.loading ? m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_5__["default"], {
      count: 3
    }) : !this.hasStore ? m("p", {
      className: "MpWishlist-empty"
    }, this.t('no_store')) : m('[', null, this.draft ? this.renderForm() : m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary MpCoupons-new",
      icon: "fas fa-plus",
      onclick: () => this.draft = this.newDraft()
    }, this.t('new')), this.coupons.length === 0 && !this.draft ? m("p", {
      className: "MpWishlist-empty"
    }, this.t('empty')) : m("div", {
      className: "MpCoupons-list"
    }, this.coupons.map(c => this.renderRow(c))))));
  }
  renderForm() {
    const d = this.draft;
    return m("div", {
      className: "MpCoupons-form"
    }, m("div", {
      className: "MpCoupons-formRow"
    }, m("label", null, this.t('field_code'), m("input", {
      className: "FormControl",
      value: d.code,
      maxlength: 60,
      placeholder: "PROMO10",
      oninput: e => d.code = e.target.value
    })), m("label", null, this.t('field_type'), m("select", {
      className: "FormControl",
      value: d.discount_type,
      onchange: e => d.discount_type = e.target.value,
      "aria-label": flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('field_type'))
    }, m("option", {
      value: "percent"
    }, this.t('type_percent')), m("option", {
      value: "fixed"
    }, this.t('type_fixed')))), m("label", null, this.t('field_value'), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      value: d.discount_value,
      oninput: e => d.discount_value = e.target.value
    })), m("label", null, this.t('field_max'), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "1",
      value: d.max_redemptions,
      oninput: e => d.max_redemptions = e.target.value
    })), m("label", {
      className: "MpCoupons-check"
    }, m("input", {
      type: "checkbox",
      checked: d.active,
      onchange: e => d.active = e.target.checked
    }), " ", this.t('field_active'))), m("p", {
      className: "MpCoupons-hint"
    }, this.t('scope_hint')), m("div", {
      className: "MpCoupons-formActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.saving,
      onclick: () => this.save()
    }, this.t('save')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      disabled: this.saving,
      onclick: () => this.draft = null
    }, this.t('cancel'))));
  }
  renderRow(c) {
    const value = c.discount_type === 'percent' ? "".concat(c.discount_value, "%") : (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(c.discount_value);
    const uses = c.max_redemptions > 0 ? "".concat(c.times_redeemed, "/").concat(c.max_redemptions) : String(c.times_redeemed);
    return m("div", {
      className: 'MpCoupons-row' + (c.active ? '' : ' is-inactive'),
      key: c.id
    }, m("div", {
      className: "MpCoupons-rowMain"
    }, m("code", {
      className: "MpCoupons-code"
    }, c.code), m("span", {
      className: "MpCoupons-value"
    }, value), !c.active && m("span", {
      className: "MpCoupons-badge"
    }, this.t('inactive'))), m("div", {
      className: "MpCoupons-rowMeta"
    }, m("span", null, this.t('uses', {
      count: uses
    }))), m("div", {
      className: "MpCoupons-rowActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-pen",
      onclick: () => this.draft = this.editDraft(c),
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('edit'))
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-trash",
      onclick: () => this.remove(c),
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('delete'))
    })));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyCouponsPage', MyCouponsPage);

/***/ },

/***/ "./src/forum/components/MyCoursesPage.tsx"
/*!************************************************!*\
  !*** ./src/forum/components/MyCoursesPage.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyCoursesPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");








class MyCoursesPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "courses", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "_loadStarted", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCourses-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.courses.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_7__.loginGuard)()) return;
    this.load();
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/my/courses');
      this.courses = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      var _e$response;
      this.courses = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.courses.' + k, vars);
  }
  view() {
    if (!(0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.coursesEnabled)()) return (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.renderCoursesUnavailable)();
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_7__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    return m("div", {
      className: "MarketplacePage MpCourses"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("div", {
      className: "container"
    }, this.renderHero(), this.loading ? m("div", {
      className: "MpCourses-grid"
    }, [0, 1, 2].map(i => m("div", {
      className: "MpCourses-card MpCourses-card--skeleton",
      key: i
    }))) : this.error ? m("div", {
      className: "MpCourses-error"
    }, m("p", null, this.t('load_error')), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary",
      onclick: () => this.load()
    }, this.t('retry'))) : this.courses.length === 0 ? m("div", {
      className: "MpCourses-empty MpEmpty"
    }, m("i", {
      className: "fas fa-graduation-cap"
    }), m("p", null, this.t('empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.courses_store'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, this.t('browse'))) : m("div", {
      className: "MpCourses-grid"
    }, this.courses.map(c => this.renderCard(c)))));
  }
  renderHero() {
    const total = this.courses.length;
    const done = this.courses.filter(c => c.progress >= 100).length;
    const inProgress = this.courses.filter(c => c.progress > 0 && c.progress < 100).length;
    const stats = [[total, this.t('stat_total')], [inProgress, this.t('stat_in_progress')], [done, this.t('stat_done')]];
    return m("header", {
      className: "MpCoursesHero"
    }, m("div", {
      className: "MpCoursesHero-head"
    }, m("h1", {
      className: "MpCoursesHero-title"
    }, this.t('title')), m("p", {
      className: "MpCoursesHero-sub"
    }, this.t('subtitle'))), !this.loading && total > 0 && m("div", {
      className: "MpCoursesHero-stats"
    }, stats.map(_ref => {
      let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 2),
        n = _ref2[0],
        label = _ref2[1];
      return m("div", {
        className: "MpCoursesHero-stat",
        key: label
      }, m("strong", null, n), m("small", null, label));
    })));
  }
  renderCard(course) {
    const href = flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.course', {
      id: course.id
    });
    return m("a", {
      className: "MpCourses-card",
      key: course.id,
      href: href,
      config: m.route.link
    }, m("div", {
      className: "MpCourses-cardThumb"
    }, course.image ? m("img", {
      src: course.image,
      alt: course.title,
      loading: "lazy"
    }) : m("i", {
      className: "fas fa-graduation-cap"
    })), m("div", {
      className: "MpCourses-cardBody"
    }, m("h3", null, course.title), m("p", {
      className: "MpCourses-cardMeta"
    }, this.t('lessons_n', {
      count: course.lesson_count
    })), m("div", {
      className: "MpCourses-progressBar"
    }, m("span", {
      style: {
        width: course.progress + '%'
      }
    })), m("p", {
      className: "MpCourses-progressLabel"
    }, this.t('progress_n', {
      percent: course.progress
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyCoursesPage', MyCoursesPage);

/***/ },

/***/ "./src/forum/components/MyMarketplacePage.tsx"
/*!****************************************************!*\
  !*** ./src/forum/components/MyMarketplacePage.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyMarketplacePage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");







/**
 * Hub unificado "Minha conta do marketplace": mostra um dashboard com as
 * 4 áreas (Pedidos, Downloads, Pacotes, Assinaturas) + atalhos. Existe
 * para a nav não precisar listar 4 itens separados — o SessionDropdown
 * aponta apenas para aqui e o usuário navega a partir desta página.
 */
class MyMarketplacePage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "stats", {
      orders_count: null,
      products_count: null,
      downloads_count: null,
      packages_count: null,
      courses_count: null,
      subscriptions_count: null,
      subscriptions_active: null,
      refund_requests_count: null,
      refund_requests_pending: 0
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    /**
     * Mapa por seção do hub — recebe `true` quando aquele endpoint falhou
     * no último `load()`. O render usa pra exibir um badge "Falha ao carregar"
     * sobre o card afetado, em vez de mostrar "0" como se estivesse vazio.
     */
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "sectionErrors", {
      orders: false,
      downloads: false,
      packages: false,
      subscriptions: false,
      refunds: false
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.account.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__.loginGuard)()) return;
    this.load();
  }
  async load() {
    this.loading = true;
    this.sectionErrors = {
      orders: false,
      downloads: false,
      packages: false,
      subscriptions: false,
      refunds: false
    };
    m.redraw();
    try {
      var _r$data, _d$orders_count, _d$products_count, _d$downloads_count, _d$packages_count, _d$courses_count, _d$subscriptions_coun, _d$subscriptions_acti, _d$refund_requests_co, _d$refund_requests_pe, _d$last_order_total, _d$last_order_date, _d$last_order_referen;
      // UMA requisição com COUNT(*) no servidor — antes eram 6 chamadas,
      // cada uma baixando a lista inteira só pra contar (lento).
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/my/stats');
      const d = (_r$data = r.data) != null ? _r$data : {};
      this.stats = {
        orders_count: (_d$orders_count = d.orders_count) != null ? _d$orders_count : 0,
        products_count: (_d$products_count = d.products_count) != null ? _d$products_count : 0,
        downloads_count: (_d$downloads_count = d.downloads_count) != null ? _d$downloads_count : 0,
        packages_count: (_d$packages_count = d.packages_count) != null ? _d$packages_count : 0,
        courses_count: (_d$courses_count = d.courses_count) != null ? _d$courses_count : 0,
        subscriptions_count: (_d$subscriptions_coun = d.subscriptions_count) != null ? _d$subscriptions_coun : 0,
        subscriptions_active: (_d$subscriptions_acti = d.subscriptions_active) != null ? _d$subscriptions_acti : 0,
        refund_requests_count: (_d$refund_requests_co = d.refund_requests_count) != null ? _d$refund_requests_co : 0,
        refund_requests_pending: (_d$refund_requests_pe = d.refund_requests_pending) != null ? _d$refund_requests_pe : 0,
        last_order_total: (_d$last_order_total = d.last_order_total) != null ? _d$last_order_total : null,
        last_order_date: (_d$last_order_date = d.last_order_date) != null ? _d$last_order_date : null,
        last_order_reference: (_d$last_order_referen = d.last_order_reference) != null ? _d$last_order_referen : null
      };
    } catch (e) {
      const msg = flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.account.partial_load_error');
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error',
        dismissible: true
      }, msg || 'Não foi possível carregar o painel. Tente recarregar a página.');
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.account.' + k, vars);
  }
  formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  view() {
    var _app$session$user$dis, _app$session$user, _app$session$user2, _this$stats$subscript, _this$stats$subscript2, _this$stats$subscript3, _this$stats$subscript4;
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    // Dispara load() quando usuário loga via modal sem reload de página
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    return m("div", {
      className: "MpAccount"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title') || 'Minha conta do marketplace'), m("span", {
      className: "MpAccount-count"
    }, (_app$session$user$dis = (_app$session$user = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) == null ? void 0 : _app$session$user.displayName()) != null ? _app$session$user$dis : ''))), m("section", {
      className: "MpAccount-section"
    }, m("div", {
      className: "MpAccount-grid"
    }, !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_sellers_enabled') && !!((_app$session$user2 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) != null && _app$session$user2.attribute('marketplaceSellerActive')) && this.renderCard({
      icon: 'fas fa-box-open',
      color: '#0d9488',
      title: this.t('products_title') || 'Meus produtos',
      desc: this.t('products_desc') || 'Gerencie os produtos que você vende.',
      value: this.stats.products_count,
      valueLabel: this.t('products_label') || 'produtos',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_products'),
      errored: false
    }), this.renderCard({
      icon: 'fas fa-receipt',
      color: '#3f88f6',
      title: this.t('orders_title') || 'Meus pedidos',
      desc: this.t('orders_desc') || 'Veja o histórico de todas as compras e status.',
      value: this.stats.orders_count,
      valueLabel: this.t('orders_label') || 'pedidos',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.orders'),
      errored: this.sectionErrors.orders
    }), this.renderCard({
      icon: 'fas fa-cloud-download-alt',
      color: '#22c55e',
      title: this.t('downloads_title') || 'Meus downloads',
      desc: this.t('downloads_desc') || 'Baixe seus arquivos digitais comprados.',
      value: this.stats.downloads_count,
      valueLabel: this.t('downloads_label') || 'itens',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.downloads'),
      errored: this.sectionErrors.downloads
    }), !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_course_enabled') && this.renderCard({
      icon: 'fas fa-graduation-cap',
      color: '#0ea5e9',
      title: this.t('courses_title') || 'Meus cursos',
      desc: this.t('courses_desc') || 'Acesse os cursos que você comprou.',
      value: this.stats.courses_count,
      valueLabel: this.t('courses_label') || 'cursos',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses'),
      errored: false
    }), !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_composer_enabled') && this.renderCard({
      icon: 'fab fa-php',
      color: '#8b5cf6',
      title: this.t('packages_title') || 'Pacotes Composer',
      desc: this.t('packages_desc') || 'Credenciais e pacotes prontos para composer require.',
      value: this.stats.packages_count,
      valueLabel: this.t('packages_label') || 'pacotes',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.packages'),
      errored: this.sectionErrors.packages
    }), this.renderCard({
      icon: 'fas fa-sync-alt',
      color: '#e7672e',
      title: this.t('subs_title') || 'Assinaturas',
      desc: this.t('subs_desc') || 'Gerencie suas assinaturas ativas.',
      value: this.stats.subscriptions_active,
      valueLabel: this.t('subs_label') || 'ativas',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.subscriptions'),
      hint: ((_this$stats$subscript = this.stats.subscriptions_count) != null ? _this$stats$subscript : 0) > ((_this$stats$subscript2 = this.stats.subscriptions_active) != null ? _this$stats$subscript2 : 0) ? ((_this$stats$subscript3 = this.stats.subscriptions_count) != null ? _this$stats$subscript3 : 0) - ((_this$stats$subscript4 = this.stats.subscriptions_active) != null ? _this$stats$subscript4 : 0) + ' ' + (this.t('subs_hint_cancelled') || 'canceladas') : undefined,
      errored: this.sectionErrors.subscriptions
    }), !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_requests_enabled') && this.renderCard({
      icon: 'fas fa-undo-alt',
      color: '#ef4444',
      title: this.t('refunds_title') || 'Reembolsos',
      desc: this.t('refunds_desc') || 'Acompanhe suas solicitações de reembolso.',
      value: this.stats.refund_requests_count,
      valueLabel: this.t('refunds_label') || 'solicitações',
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.refund_requests'),
      hint: this.stats.refund_requests_pending > 0 ? this.stats.refund_requests_pending + ' ' + (this.t('refunds_hint_pending') || 'em análise') : undefined,
      errored: this.sectionErrors.refunds
    })), m("div", {
      className: "MpAccount-shortcuts"
    }, m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja'), !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_course_enabled') && m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.courses_store'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline"
    }, m("i", {
      className: "fas fa-graduation-cap"
    }), " ", this.t('go_courses') || 'Cursos'), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.wishlist'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline"
    }, m("i", {
      className: "fas fa-heart"
    }), " ", this.t('go_wishlist') || 'Lista de desejos'), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.messages'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline"
    }, m("i", {
      className: "fas fa-comments"
    }), " ", flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.messages.title')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.cart'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline"
    }, m("i", {
      className: "fas fa-shopping-cart"
    }), " ", this.t('go_cart') || 'Carrinho'))));
  }
  renderCard(cfg) {
    return m("a", {
      href: cfg.href,
      config: m.route.link,
      className: 'MpAccount-card' + (cfg.errored ? ' is-errored' : '')
    }, m("div", {
      className: "MpAccount-cardIcon",
      style: {
        '--mp-icon-bg': cfg.color + '1f',
        '--mp-icon-fg': cfg.color
      }
    }, m("i", {
      className: cfg.icon
    })), m("div", {
      className: "MpAccount-cardBody"
    }, m("h3", {
      className: "MpAccount-cardTitle"
    }, cfg.title), m("p", {
      className: "MpAccount-cardDesc"
    }, cfg.desc), cfg.errored && m("span", {
      className: "MpAccount-cardError",
      title: String(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.account.section_load_failed')) || 'Falha ao carregar esta seção'
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), ' ', flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.account.section_load_failed') || 'Falha ao carregar')), m("div", {
      className: "MpAccount-cardStat"
    }, m("strong", null, cfg.errored || cfg.value === null || cfg.value === undefined ? '-' : cfg.value), m("small", null, cfg.valueLabel), cfg.hint && m("em", null, cfg.hint)), m("i", {
      className: "fas fa-chevron-right MpAccount-cardArrow"
    }));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyMarketplacePage', MyMarketplacePage);

/***/ },

/***/ "./src/forum/components/MyMessagesPage.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/MyMessagesPage.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyMessagesPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/helpers/humanTime */ "flarum/common/helpers/humanTime");
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_maskSensitive__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/maskSensitive */ "./src/common/utils/maskSensitive.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");











/**
 * "Minhas mensagens": lista as conversas do usuario nos dois papeis. Com
 * ?seller=ID na URL, abre um compositor para iniciar uma conversa com aquela
 * loja (entrada vinda do botao "Falar com a loja").
 */
class MyMessagesPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "conversations", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "sending", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.loginGuard)()) return;
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.messages.' + k, vars);
  }
  get sellerParam() {
    return parseInt(m.route.param('seller') || '0', 10);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', '/marketplace/my/conversations');
      this.conversations = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.conversations = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async startThread() {
    const body = this.draft.trim();
    if (!body || this.sending) return;
    this.sending = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/my/conversations', {
        seller_id: this.sellerParam,
        body
      });
      this.draft = '';
      m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.conversation', {
        id: r.data.conversation_id
      }));
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('send_failed'));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpMessages"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_7__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title')))), m("section", {
      className: "MpAccount-section"
    }, this.sellerParam > 0 && this.renderCompose(), this.loading ? m("div", {
      className: "MpWishlist-loading"
    }, m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), null)) : this.conversations.length === 0 ? m("p", {
      className: "MpWishlist-empty"
    }, this.t('empty')) : m("div", {
      className: "MpMessages-list"
    }, this.conversations.map(c => this.renderRow(c)))));
  }
  renderCompose() {
    return m("div", {
      className: "MpMessages-compose"
    }, m("label", null, this.t('new_to_store')), m("textarea", {
      className: "FormControl",
      rows: 3,
      value: this.draft,
      maxlength: 5000,
      placeholder: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('placeholder')),
      oninput: e => this.draft = e.target.value,
      onkeydown: e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.startThread();
        }
      }
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.sending,
      disabled: !this.draft.trim(),
      onclick: () => this.startThread()
    }, this.t('send')));
  }
  renderRow(c) {
    return m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.conversation', {
        id: c.id
      }),
      config: m.route.link,
      className: 'MpMessages-row' + (c.unread > 0 ? ' is-unread' : ''),
      key: c.id
    }, m("div", {
      className: "MpMessages-rowIcon"
    }, m("i", {
      className: 'fas ' + (c.role === 'seller' ? 'fa-user' : 'fa-store')
    })), m("div", {
      className: "MpMessages-rowBody"
    }, m("div", {
      className: "MpMessages-rowTop"
    }, m("strong", null, c.other_name), c.last_message_at && m("span", {
      className: "MpMessages-rowTime"
    }, flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_6___default()(new Date(c.last_message_at)))), m("div", {
      className: "MpMessages-rowPreview"
    }, (0,_common_utils_maskSensitive__WEBPACK_IMPORTED_MODULE_9__.maskSensitive)(c.last_preview))), c.unread > 0 && m("span", {
      className: "MpMessages-badge"
    }, c.unread));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyMessagesPage', MyMessagesPage);

/***/ },

/***/ "./src/forum/components/MyOrdersPage.tsx"
/*!***********************************************!*\
  !*** ./src/forum/components/MyOrdersPage.tsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyOrdersPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");









class MyOrdersPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "orders", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "filter", 'all');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpOrders-body';
    // Usa my_orders.title (consistente com o resto da página via this.t()).
    // A chave `orders.title` não existe sob ramon-marketplace.forum — só
    // sob admin, causando fallback pro forum title ("Avocado").
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.my_orders.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__.loginGuard)()) return;
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/my/orders');
      this.orders = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.orders = [];
    }
    this.loading = false;
    m.redraw();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.my_orders.' + k, vars);
  }
  formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  iconFor(it) {
    if (it.product_type === 'service') return 'fas fa-concierge-bell';
    if (it.package_name) return 'fab fa-php';
    if (it.product_type === 'digital') return 'fas fa-cloud-download-alt';
    return 'fas fa-box';
  }
  filtered() {
    let list = this.orders;
    if (this.filter === 'paid') list = list.filter(o => o.payment_status === 'paid');
    if (this.filter === 'pending') list = list.filter(o => o.payment_status === 'pending');
    if (this.filter === 'cancelled') list = list.filter(o => o.status === 'cancelled' || o.payment_status === 'cancelled' || o.payment_status === 'refunded');
    const q = this.search.trim().toLowerCase();
    if (q) {
      list = list.filter(o => o.reference.toLowerCase().includes(q) || o.items.some(it => (it.product_name || '').toLowerCase().includes(q)));
    }
    return list;
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    return m("div", {
      className: "MpOrders"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m("header", {
      className: "MpOrders-header"
    }, m("div", {
      className: "MpOrders-headerTitle"
    }, m("h1", null, this.t('title')), m("span", {
      className: "MpOrders-count"
    }, this.orders.length, " ", this.t('orders_count') || 'pedidos'))), m("section", {
      className: "MpOrders-section"
    }, m("div", {
      className: "MpOrders-toolbar"
    }, m("div", {
      className: "MpOrders-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder') || 'Buscar por produto ou referência...',
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        m.redraw();
      }
    })), m("div", {
      className: "MpOrders-filters"
    }, [{
      k: 'all',
      label: this.t('filter_all') || 'Todos'
    }, {
      k: 'paid',
      label: this.t('filter_paid') || 'Pagos'
    }, {
      k: 'pending',
      label: this.t('filter_pending') || 'Pendentes'
    }, {
      k: 'cancelled',
      label: this.t('filter_cancelled') || 'Cancelados'
    }].map(f => m("button", {
      type: "button",
      key: f.k,
      className: "MpOrders-filter ".concat(this.filter === f.k ? 'is-active' : ''),
      onclick: () => {
        this.filter = f.k;
        m.redraw();
      }
    }, f.label))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary MpOrders-shopBtn"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja')), this.loading ? this.renderSkeleton() : list.length === 0 ? this.renderEmpty() : m("div", {
      className: "MpOrders-list"
    }, list.map(o => this.renderCard(o)))));
  }
  renderCard(o) {
    const paid = o.payment_status === 'paid';
    const pending = o.payment_status === 'pending';
    const cancelled = o.status === 'cancelled' || o.payment_status === 'cancelled' || o.payment_status === 'refunded';
    const statusCls = paid ? 'paid' : pending ? 'pending' : cancelled ? 'cancelled' : 'pending';
    return m("div", {
      className: "MpOrders-card",
      key: o.id
    }, m("div", {
      className: "MpOrders-cardHead"
    }, m("div", {
      className: "MpOrders-cardHead-left"
    }, m("div", {
      className: "MpOrders-cardRef"
    }, m("i", {
      className: "fas fa-receipt"
    }), " ", o.reference), m("div", {
      className: "MpOrders-cardDate"
    }, m("i", {
      className: "far fa-calendar"
    }), " ", this.formatDate(o.created_at || o.paid_at || o.updated_at))), m("div", {
      className: "MpOrders-cardHead-right"
    }, o.payment_method === 'grant' && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--private",
      title: this.t('grant_hint') || 'Acesso de cortesia'
    }, m("i", {
      className: "fas fa-gift"
    }), " ", this.t('grant_label') || 'Cortesia'), m("span", {
      className: "MpChip MpOrders-statusChip MpOrders-statusChip--".concat(statusCls)
    }, m("span", {
      className: "dot"
    }), this.t('status_' + o.payment_status) || o.payment_status), m("div", {
      className: "MpOrders-cardTotal"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_6__.formatMoney)(o.total)))), m("div", {
      className: "MpOrders-items"
    }, o.items.map(it => this.renderItem(it))), m("div", {
      className: "MpOrders-cardFoot"
    }, m("span", {
      className: "MpOrders-cardFoot-meta"
    }, o.items_count, " ", o.items_count === 1 ? this.t('items_singular') || 'item' : this.t('items_plural') || 'itens'), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.order.detail', {
        id: o.id
      }),
      config: m.route.link,
      className: "MpOrders-cardFoot-link"
    }, this.t('view_details') || 'Ver detalhes', " ", m("i", {
      className: "fas fa-chevron-right"
    }))));
  }
  renderItem(it) {
    const color = this.colorFor(it.product_name || 'x');
    const href = (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_7__.productUrl)({
      id: it.product_id,
      package_name: it.package_name,
      slug: it.slug
    });
    return m("a", {
      href: href,
      config: m.route.link,
      className: "MpOrders-item",
      key: it.id
    }, m("div", {
      className: "MpOrders-itemIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, it.product_image ? m("img", {
      src: "/assets/marketplace/".concat(it.product_image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: this.iconFor(it)
    })), m("div", {
      className: "MpOrders-itemBody"
    }, m("div", {
      className: "MpOrders-itemName"
    }, it.product_name), m("div", {
      className: "MpOrders-itemMeta"
    }, it.package_name && m("code", null, it.package_name), it.quantity > 1 && m("span", null, "\xD7 ", it.quantity), it.product_type === 'service' && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-concierge-bell"
    }), " ", this.t('type_service') || 'Serviço'))), m("div", {
      className: "MpOrders-itemPrice"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_6__.formatMoney)(it.price * it.quantity)));
  }
  renderEmpty() {
    return m("div", {
      className: "MpOrders-empty"
    }, m("i", {
      className: "fas fa-receipt"
    }), m("p", null, this.t('empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja'));
  }
  renderSkeleton() {
    return m("div", {
      className: "MpOrders-list"
    }, [0, 1].map(i => m("div", {
      key: String(i),
      className: "MpOrders-cardSkel"
    }, m("div", {
      className: "MpOrders-skelLine MpOrders-skelLine--md shimmer"
    }), m("div", {
      className: "MpOrders-skelLine MpOrders-skelLine--full shimmer"
    }), m("div", {
      className: "MpOrders-skelLine MpOrders-skelLine--lg shimmer"
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyOrdersPage', MyOrdersPage);

/***/ },

/***/ "./src/forum/components/MyProductsPage.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/MyProductsPage.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyProductsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! flarum/common/helpers/humanTime */ "flarum/common/helpers/humanTime");
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_7___default = /*#__PURE__*/__webpack_require__.n(flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_7__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");
/* harmony import */ var _SellerProductModal__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./SellerProductModal */ "./src/forum/components/SellerProductModal.tsx");













/**
 * "Meus produtos": o vendedor cria/edita/remove os próprios produtos digitais
 * num modal rico (mesma linguagem do form do admin) e envia o arquivo. Só
 * aparecem na vitrine quando a loja está aprovada.
 */
class MyProductsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "hasStore", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "storeActive", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "products", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadingId", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadProgress", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "bumpingId", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "bumpEnabled", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "bumpCooldownHours", 24);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "bumpIsPremium", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_11__.loginGuard)()) return;
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.my_products.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data, _r$meta, _r$meta2, _r$meta3, _r$meta$bump_cooldown, _r$meta4, _r$meta5;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('GET', '/marketplace/my/products');
      this.products = (_r$data = r.data) != null ? _r$data : [];
      this.hasStore = !!((_r$meta = r.meta) != null && _r$meta.has_store);
      this.storeActive = !!((_r$meta2 = r.meta) != null && _r$meta2.store_active);
      this.bumpEnabled = ((_r$meta3 = r.meta) == null ? void 0 : _r$meta3.bump_enabled) !== false;
      this.bumpCooldownHours = Number((_r$meta$bump_cooldown = (_r$meta4 = r.meta) == null ? void 0 : _r$meta4.bump_cooldown_hours) != null ? _r$meta$bump_cooldown : 24);
      this.bumpIsPremium = !!((_r$meta5 = r.meta) != null && _r$meta5.bump_is_premium);
    } catch (e) {
      this.products = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  openModal(product) {
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_SellerProductModal__WEBPACK_IMPORTED_MODULE_12__["default"], {
      product,
      onSaved: () => this.load()
    });
  }
  async remove(p) {
    if (!confirm(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('confirm_delete')))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('DELETE', "/marketplace/my/products/".concat(p.id));
      await this.load();
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('delete_failed'));
    }
  }
  async bump(p) {
    if (this.bumpingId) return;
    this.bumpingId = p.id;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('POST', "/marketplace/my/products/".concat(p.id, "/bump"));
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('bump_done'));
      await this.load();
    } catch (e) {
      var _e$response;
      const code = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code === 'cooldown' ? 'bump_wait' : 'bump_failed'));
    } finally {
      this.bumpingId = null;
      m.redraw();
    }
  }
  pickFile(p, e) {
    var _input$files;
    const input = e.target;
    const file = (_input$files = input.files) == null ? void 0 : _input$files[0];
    if (!file) return;
    this.uploadingId = p.id;
    this.uploadProgress = 0;
    const fd = new FormData();
    fd.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/my/products/".concat(p.id, "/file"));
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-CSRF-Token', (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken);
    xhr.upload.onprogress = ev => {
      if (ev.lengthComputable) {
        this.uploadProgress = Math.round(ev.loaded / ev.total * 100);
        m.redraw();
      }
    };
    xhr.onload = () => {
      this.uploadingId = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'success'
        }, this.t('file_uploaded'));
        this.load();
      } else {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'error'
        }, this.t('file_upload_failed'));
        m.redraw();
      }
    };
    xhr.onerror = () => {
      this.uploadingId = null;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('file_upload_failed'));
      m.redraw();
    };
    xhr.send(fd);
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_11__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpMyProducts"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_8__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title')))), m("section", {
      className: "MpAccount-section"
    }, this.renderBody()));
  }
  renderBody() {
    if (this.loading) return m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_4__["default"], {
      variant: "list"
    });
    if (!this.hasStore) {
      return m("div", {
        className: "MpStore-notice MpStore-notice--info"
      }, m("i", {
        className: "fas fa-store-slash"
      }), m("div", null, m("strong", null, this.t('no_store_title')), m("p", null, this.t('no_store_desc')), m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_5___default()), {
        className: "Button Button--primary",
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.store'),
        icon: "fas fa-store"
      }, this.t('go_store'))));
    }
    return m('[', null, !this.storeActive && m("p", {
      className: "MpStore-notice MpStore-notice--info"
    }, m("i", {
      className: "fas fa-clock"
    }), " ", m("span", null, this.t('store_pending_hint'))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      onclick: () => this.openModal(null)
    }, this.t('new_product')), this.bumpEnabled && m("p", {
      className: "MpMyProducts-bumpHint"
    }, m("i", {
      className: "fas fa-arrow-up"
    }), ' ', m("span", null, this.t('bump_hint', {
      hours: this.bumpCooldownHours
    }), this.bumpIsPremium && m("span", {
      className: "MpMyProducts-bumpPremium"
    }, " ", this.t('bump_premium_on')))), this.products.length === 0 ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, this.t('empty')) : m("div", {
      className: "MpMyProducts-list"
    }, this.products.map(p => this.renderRow(p))));
  }
  renderRow(p) {
    return m("div", {
      className: "MpMyProducts-row",
      key: p.id
    }, m("div", {
      className: "MpMyProducts-rowMain"
    }, m("strong", null, p.name), m("span", {
      className: "MpMyProducts-price"
    }, p.price > 0 ? (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_10__.formatMoney)(p.price) : this.t('free')), !p.active && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--disabled"
    }, this.t('inactive')), p.has_file ? m("span", {
      className: "MpMyProducts-file"
    }, m("i", {
      className: "fas fa-check-circle"
    }), " ", p.original_filename) : m("span", {
      className: "MpMyProducts-file MpMyProducts-file--missing"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), " ", this.t('no_file'))), m("div", {
      className: "MpMyProducts-rowActions"
    }, this.bumpEnabled && this.renderBumpButton(p), m("label", {
      className: "Button Button--small"
    }, this.uploadingId === p.id ? this.uploadProgress + '%' : this.t('upload_file'), m("input", {
      type: "file",
      style: {
        display: 'none'
      },
      onchange: e => this.pickFile(p, e)
    })), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--small Button--icon",
      icon: "fas fa-edit",
      onclick: () => this.openModal(p)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--small Button--icon",
      icon: "fas fa-trash",
      onclick: () => this.remove(p)
    })));
  }
  renderBumpButton(p) {
    const canBump = p.can_bump !== false && !p.next_bump_at;
    if (canBump) {
      return m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button Button--small MpMyProducts-bump",
        icon: "fas fa-arrow-up",
        loading: this.bumpingId === p.id,
        onclick: () => this.bump(p)
      }, this.t('bump'));
    }
    return m("span", {
      className: "Button Button--small MpMyProducts-bump is-waiting",
      title: flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('bump_wait'))
    }, m("i", {
      className: "fas fa-clock"
    }), " ", p.next_bump_at ? flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_7___default()(new Date(p.next_bump_at)) : '');
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyProductsPage', MyProductsPage);

/***/ },

/***/ "./src/forum/components/MyRefundRequestsPage.tsx"
/*!*******************************************************!*\
  !*** ./src/forum/components/MyRefundRequestsPage.tsx ***!
  \*******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyRefundRequestsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");








/**
 * Página /my/refund-requests — lista das solicitações abertas pelo
 * cliente. Padrão visual MP: header com title+count, toolbar com search+
 * filters+CTA, lista de cards estilo MpOrders.
 *
 * Se setting marketplace.refund_requests_enabled=0, redireciona pro hub
 * (defesa em profundidade — a rota PHP/JS já não é registrada nesse caso).
 */
class MyRefundRequestsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "items", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "filter", 'all');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_disabled", false);
  }
  oninit(vnode) {
    var _app$forum;
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpRefundRequests-body';

    // Defesa em profundidade: se admin desativou via toggle, manda
    // pro hub. PHP/JS já não registram a rota nesse caso, mas se o JS
    // antigo ficou em cache, o usuário ainda é redirecionado.
    if (!((_app$forum = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum.attribute('marketplace_refund_requests_enabled'))) {
      this._disabled = true;
      // setTimeout pra não quebrar o ciclo do oninit do Mithril
      setTimeout(() => m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.account')), 0);
      return;
    }
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(this.t('page_title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_7__.loginGuard)()) return;
    this._loadStarted = true;
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.refund_request.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/my/refund-requests');
      this.items = r.data || [];
    } catch (_unused) {
      this.items = [];
    }
    this.loading = false;
    m.redraw();
  }
  formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  filtered() {
    let list = this.items;
    if (this.filter !== 'all') list = list.filter(i => i.status === this.filter);
    const q = this.search.trim().toLowerCase();
    if (q) {
      list = list.filter(i => (i.product_name || '').toLowerCase().includes(q) || String(i.order_id).includes(q) || i.reason.toLowerCase().includes(q));
    }
    return list;
  }
  view() {
    if (this._disabled) return null;
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_7__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    const counts = {
      pending: this.items.filter(i => i.status === 'pending').length,
      approved: this.items.filter(i => i.status === 'approved').length,
      denied: this.items.filter(i => i.status === 'denied').length
    };
    return m("div", {
      className: "MpRefundRequests"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m("header", {
      className: "MpRefundRequests-header"
    }, m("div", {
      className: "MpRefundRequests-headerTitle"
    }, m("h1", null, this.t('page_title')), m("span", {
      className: "MpRefundRequests-count"
    }, this.items.length, " ", this.t('total_count') || 'solicitações'))), m("section", {
      className: "MpRefundRequests-section"
    }, m("div", {
      className: "MpRefundRequests-toolbar"
    }, m("div", {
      className: "MpRefundRequests-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder') || 'Buscar por produto, pedido ou motivo...',
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        m.redraw();
      }
    })), m("div", {
      className: "MpRefundRequests-filters"
    }, [{
      k: 'all',
      label: this.t('filter_all')
    }, {
      k: 'pending',
      label: this.t('filter_pending'),
      count: counts.pending
    }, {
      k: 'approved',
      label: this.t('filter_approved'),
      count: counts.approved
    }, {
      k: 'denied',
      label: this.t('filter_denied'),
      count: counts.denied
    }].map(f => m("button", {
      type: "button",
      key: f.k,
      className: "MpRefundRequests-filter ".concat(this.filter === f.k ? 'is-active' : ''),
      onclick: () => {
        this.filter = f.k;
        m.redraw();
      }
    }, f.label, f.count !== undefined && f.count > 0 && m("span", {
      className: "MpRefundRequests-filterBadge"
    }, f.count)))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.orders'),
      config: m.route.link,
      className: "MpBtn MpBtn--outline MpRefundRequests-ordersBtn"
    }, m("i", {
      className: "fas fa-receipt"
    }), " ", this.t('go_orders') || 'Ver pedidos')), this.loading ? this.renderSkeleton() : list.length === 0 ? this.renderEmpty() : m("div", {
      className: "MpRefundRequests-list"
    }, list.map(it => this.renderCard(it)))));
  }
  renderCard(it) {
    return m("div", {
      className: "MpRefundRequests-card MpRefundRequests-card--".concat(it.status),
      key: it.id
    }, m("div", {
      className: "MpRefundRequests-cardHead"
    }, m("div", {
      className: "MpRefundRequests-cardHeadLeft"
    }, m("span", {
      className: "MpChip MpChip--".concat(it.status)
    }, this.t('status_' + it.status)), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.order.detail', {
        id: it.order_id
      }),
      config: m.route.link,
      className: "MpRefundRequests-cardOrder"
    }, this.t('order') || 'Pedido', " #", it.order_id)), m("div", {
      className: "MpRefundRequests-cardHeadRight"
    }, m("span", {
      className: "MpRefundRequests-cardDate"
    }, this.formatDate(it.created_at)), it.status === 'approved' && it.refund_amount !== null && m("span", {
      className: "MpRefundRequests-cardAmount"
    }, m("i", {
      className: "fas fa-undo-alt"
    }), " ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_6__.formatMoney)(it.refund_amount)))), m("div", {
      className: "MpRefundRequests-cardBody"
    }, it.product_name && m("div", {
      className: "MpRefundRequests-cardProduct"
    }, m("i", {
      className: "fas fa-box"
    }), m("span", null, it.product_name)), m("div", {
      className: "MpRefundRequests-block"
    }, m("span", {
      className: "MpRefundRequests-label"
    }, this.t('your_reason') || 'Seu motivo'), m("p", null, it.reason)), it.admin_response && m("div", {
      className: "MpRefundRequests-block MpRefundRequests-block--response"
    }, m("span", {
      className: "MpRefundRequests-label"
    }, m("i", {
      className: "fas fa-reply"
    }), " ", this.t('admin_response') || 'Resposta do administrador', m("small", null, "\xB7 ", this.formatDate(it.decided_at))), m("p", null, it.admin_response))));
  }
  renderEmpty() {
    return m("div", {
      className: "MpRefundRequests-empty"
    }, m("i", {
      className: "fas fa-undo-alt"
    }), m("p", null, this.filter === 'all' ? this.t('empty_all') || 'Você ainda não solicitou nenhum reembolso. Quando precisar, abra uma solicitação a partir do detalhe do pedido.' : this.t('empty_filter') || 'Tente outro filtro acima.'), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.orders'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-receipt"
    }), " ", this.t('go_orders') || 'Ver meus pedidos'));
  }
  renderSkeleton() {
    return m("div", {
      className: "MpRefundRequests-list"
    }, [0, 1].map(i => m("div", {
      key: String(i),
      className: "MpRefundRequests-cardSkel"
    }, m("div", {
      className: "MpRefundRequests-skelLine MpRefundRequests-skelLine--md shimmer"
    }), m("div", {
      className: "MpRefundRequests-skelLine MpRefundRequests-skelLine--full shimmer"
    }), m("div", {
      className: "MpRefundRequests-skelLine MpRefundRequests-skelLine--lg shimmer"
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyRefundRequestsPage', MyRefundRequestsPage);

/***/ },

/***/ "./src/forum/components/MyStorePage.tsx"
/*!**********************************************!*\
  !*** ./src/forum/components/MyStorePage.tsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyStorePage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _SellerAnalytics__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./SellerAnalytics */ "./src/forum/components/SellerAnalytics.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");











/**
 * "Minha Loja": ponto de entrada do vendedor. Mostra o formulário de abertura
 * (quando o membro tem a permissão marketplace.sell e ainda não abriu loja),
 * ou o painel da loja existente — status de aprovação + edição dos dados. O
 * formulário só envia store_name/bio/logo: status e comissão são decisão do
 * admin (a defesa server-side vive em SaveMyStoreController).
 */
class MyStorePage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "errored", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "store", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "meta", {
      enabled: false,
      can_sell: false
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "connecting", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "refreshing", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadingLogo", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "form", {
      store_name: '',
      bio: ''
    });
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.loginGuard)()) return;
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.store.' + k, vars);
  }
  async load() {
    this.loading = true;
    this.errored = false;
    m.redraw();
    try {
      var _r$data, _r$meta;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('GET', '/marketplace/my/store');
      this.store = (_r$data = r.data) != null ? _r$data : null;
      this.meta = (_r$meta = r.meta) != null ? _r$meta : {
        enabled: false,
        can_sell: false
      };
      if (this.store) {
        var _this$store$store_nam, _this$store$bio;
        this.form = {
          store_name: (_this$store$store_nam = this.store.store_name) != null ? _this$store$store_nam : '',
          bio: (_this$store$bio = this.store.bio) != null ? _this$store$bio : ''
        };
      }
    } catch (e) {
      this.errored = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /** URL do logo: filename do upload vira /assets/marketplace/...; URL/data fica como está. */
  logoUrl(logo) {
    if (!logo) return null;
    return /^(https?:|data:|\/)/.test(logo) ? logo : '/assets/marketplace/' + logo;
  }
  async uploadLogo(file) {
    if (!file || this.uploadingLogo) return;
    if (file.size > 3 * 1024 * 1024) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('logo_too_large'));
      return;
    }
    this.uploadingLogo = true;
    m.redraw();
    try {
      var _json$data$logo, _json$data;
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + '/marketplace/my/store/logo', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken
        },
        body: fd
      });
      if (!res.ok) throw new Error('upload_failed');
      const json = await res.json();
      if (this.store) this.store.logo = (_json$data$logo = json == null || (_json$data = json.data) == null ? void 0 : _json$data.logo) != null ? _json$data$logo : this.store.logo;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('logo_saved'));
    } catch (_unused) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('logo_failed'));
    } finally {
      this.uploadingLogo = false;
      m.redraw();
    }
  }
  async save(creating) {
    const name = this.form.store_name.trim();
    if (!name) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('store_name_required'));
      return;
    }
    this.saving = true;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)(creating ? 'POST' : 'PATCH', '/marketplace/my/store', {
        store_name: name,
        bio: this.form.bio
      });
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      await this.load();
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'save_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code, {
        fallback: this.t('save_failed')
      }));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_10__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpStore"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_7__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title')))), m("section", {
      className: "MpAccount-section"
    }, this.renderBody()));
  }
  renderBody() {
    if (this.loading) return m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_5__["default"], {
      variant: "detail"
    });
    if (this.errored) {
      return m("div", {
        className: "MpStore-notice MpStore-notice--error"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), " ", m("span", null, this.t('load_failed')), ' ', m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button Button--text",
        onclick: () => this.load()
      }, this.t('retry')));
    }
    if (!this.meta.enabled) {
      return this.notice('info', 'fas fa-store-slash', this.t('disabled_title'), this.t('disabled_desc'));
    }
    if (this.store) return this.renderStore(this.store);
    if (!this.meta.can_sell) {
      return this.notice('info', 'fas fa-lock', this.t('no_permission_title'), this.t('no_permission_desc'));
    }
    return this.renderForm(true);
  }
  notice(kind, icon, title, desc) {
    return m("div", {
      className: 'MpStore-notice MpStore-notice--' + kind
    }, m("i", {
      className: icon
    }), m("div", null, m("strong", null, title), m("p", null, desc)));
  }
  statusBadge(status) {
    return m("span", {
      className: 'MarketplaceBadge MarketplaceBadge--' + status
    }, this.t('status_' + status));
  }
  renderStore(s) {
    return m('[', null, m("div", {
      className: "MpStore-statusCard"
    }, m("div", {
      className: "MpStore-statusRow"
    }, m("span", {
      className: "MpStore-statusLabel"
    }, this.t('status_label')), this.statusBadge(s.status)), s.status === 'pending' && m("p", {
      className: "MpStore-hint"
    }, this.t('status_pending_hint')), s.status === 'suspended' && m("p", {
      className: "MpStore-hint"
    }, this.t('status_suspended_hint'))), this.renderPayoutCard(s), m(_SellerAnalytics__WEBPACK_IMPORTED_MODULE_8__["default"], null), m("div", {
      className: "MpStore-sellerLinks"
    }, m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button MpStore-productsLink",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_products'),
      icon: "fas fa-box"
    }, this.t('manage_products')), m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_coupons'),
      icon: "fas fa-tags"
    }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.seller_coupons.manage')), m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.messages'),
      icon: "fas fa-comments"
    }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.messages.title'))), this.renderForm(false));
  }
  renderPayoutCard(s) {
    return m("div", {
      className: "MpStore-payoutCard"
    }, m("h3", null, this.t('stripe_title')), s.connected ? m('[', null, m("p", {
      className: 'MpStore-connStatus ' + (s.payouts_enabled ? 'is-ok' : 'is-pending')
    }, m("i", {
      className: 'fas ' + (s.payouts_enabled ? 'fa-check-circle' : 'fa-clock')
    }), ' ', s.payouts_enabled ? this.t('stripe_payouts_ready') : this.t('stripe_payouts_pending')), m("div", {
      className: "MpStore-payoutActions"
    }, !s.payouts_enabled && m("a", {
      className: "Button Button--primary",
      href: "https://dashboard.stripe.com/",
      target: "_blank",
      rel: "noopener noreferrer"
    }, m("i", {
      className: "fab fa-stripe-s"
    }), " ", this.t('stripe_finish_onboarding')), !s.payouts_enabled && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      icon: "fas fa-sync-alt",
      loading: this.refreshing,
      onclick: () => this.refreshStripe()
    }, this.t('stripe_refresh')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--text",
      icon: "fas fa-unlink",
      onclick: () => this.disconnectStripe()
    }, this.t('stripe_disconnect')))) : m('[', null, m("p", {
      className: "MpStore-hint"
    }, this.t('stripe_desc')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fab fa-stripe-s",
      loading: this.connecting,
      onclick: () => this.connectStripe()
    }, this.t('stripe_connect'))));
  }
  async connectStripe() {
    this.connecting = true;
    m.redraw();
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('GET', '/marketplace/connect/authorize');
      if (r != null && (_r$data2 = r.data) != null && _r$data2.url) {
        window.location.href = r.data.url;
        return;
      }
    } catch (e) {
      var _e$response2;
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'stripe_connect_failed';
      const key = code === 'not_configured' ? 'stripe_not_configured' : 'stripe_connect_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(key));
    }
    this.connecting = false;
    m.redraw();
  }
  async disconnectStripe() {
    if (!confirm(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_6___default()(this.t('stripe_disconnect_confirm')))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('POST', '/marketplace/connect/disconnect');
      await this.load();
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    }
  }
  async refreshStripe() {
    this.refreshing = true;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_9__.api)('POST', '/marketplace/connect/refresh');
      await this.load();
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('stripe_refreshed'));
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('stripe_connect_failed'));
    } finally {
      this.refreshing = false;
      m.redraw();
    }
  }
  renderForm(creating) {
    var _this$store;
    return m("div", {
      className: "MpStore-form"
    }, m("h3", null, creating ? this.t('open_title') : this.t('edit_title')), creating && m("p", {
      className: "MpStore-hint"
    }, this.t('open_desc')), !creating && m("div", {
      className: "MpStore-field"
    }, this.t('field_logo'), m("div", {
      className: "MpStore-logoRow"
    }, m("span", {
      className: "MpStore-logoPreview"
    }, (_this$store = this.store) != null && _this$store.logo ? m("img", {
      src: this.logoUrl(this.store.logo),
      alt: ""
    }) : m("i", {
      className: "fas fa-store"
    })), m("label", {
      className: 'MpStore-logoUpload' + (this.uploadingLogo ? ' is-uploading' : '')
    }, m("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/webp,image/svg+xml,.svg",
      style: {
        display: 'none'
      },
      onchange: e => {
        var _files;
        return this.uploadLogo((_files = e.target.files) == null ? void 0 : _files[0]);
      }
    }), m("i", {
      className: this.uploadingLogo ? 'fas fa-circle-notch fa-spin' : 'fas fa-upload'
    }), m("span", null, this.t('logo_choose')))), m("small", {
      className: "MpStore-hint"
    }, this.t('logo_hint'))), m("label", {
      className: "MpStore-field"
    }, this.t('field_store_name'), m("input", {
      className: "FormControl",
      maxlength: 120,
      value: this.form.store_name,
      oninput: e => this.form.store_name = e.target.value
    })), m("label", {
      className: "MpStore-field"
    }, this.t('field_bio'), m("textarea", {
      className: "FormControl",
      rows: 3,
      maxlength: 2000,
      value: this.form.bio,
      oninput: e => this.form.bio = e.target.value
    })), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-save",
      loading: this.saving,
      onclick: () => this.save(creating)
    }, creating ? this.t('create') : this.t('save')));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyStorePage', MyStorePage);

/***/ },

/***/ "./src/forum/components/MySubscriptionsPage.tsx"
/*!******************************************************!*\
  !*** ./src/forum/components/MySubscriptionsPage.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MySubscriptionsPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");









class MySubscriptionsPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "subs", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "filter", 'all');
    // ID da sub que está sendo reativada (pra mostrar spinner no botão).
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "reactivating", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpSubs-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.subscriptions.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__.loginGuard)()) return;
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/my/subscriptions');
      this.subs = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.subs = [];
    }
    this.loading = false;
    m.redraw();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.subscriptions.' + k, vars);
  }
  async regenerateLicense(sub) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__.confirmAsync)({
      title: this.t('regenerate_title') || 'Gerar nova licença',
      message: this.t('regenerate_confirm'),
      confirmLabel: this.t('regenerate_action') || 'Gerar nova'
    });
    if (!ok) return;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('POST', "/marketplace/licenses/subscription/".concat(sub.id, "/regenerate"));
      sub.license_key = r.data.license_key;
      sub.license_revoked_at = null;
      sub.can_regenerate = false;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('regenerated'));
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'regenerate_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code));
    }
    m.redraw();
  }
  async reactivate(sub) {
    if (this.reactivating !== null) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__.confirmAsync)({
      title: this.t('reactivate_title') || 'Reativar assinatura',
      message: this.t('confirm_reactivate') || 'Reativar a assinatura? Ela volta a renovar normalmente no fim do ciclo atual.',
      confirmLabel: this.t('reactivate_action') || 'Reativar'
    });
    if (!ok) return;
    this.reactivating = sub.id;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('POST', "/marketplace/my/subscriptions/".concat(sub.id, "/reactivate"));
      Object.assign(sub, r.data);
      sub.cancel_at_period_end = false;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('reactivated') || 'Assinatura reativada');
    } catch (e) {
      var _e$response$error2, _e$response2;
      const code = (_e$response$error2 = e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) != null ? _e$response$error2 : 'reactivate_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code) || this.t('reactivate_error') || 'Não foi possível reativar');
    } finally {
      this.reactivating = null;
      m.redraw();
    }
  }
  async cancel(sub, immediate) {
    if (immediate === void 0) {
      immediate = false;
    }
    const key = immediate ? 'confirm_cancel_immediate' : 'confirm_cancel';
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_2__.confirmAsync)({
      title: this.t(immediate ? 'cancel_immediate_title' : 'cancel_title') || 'Cancelar assinatura',
      message: this.t(key),
      confirmLabel: this.t('cancel_action') || 'Cancelar',
      danger: immediate
    });
    if (!ok) return;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('DELETE', "/marketplace/my/subscriptions/".concat(sub.id), {
        immediate
      });
      Object.assign(sub, r.data);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('cancelled'));
    } catch (_unused2) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('cancel_error'));
    }
    m.redraw();
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  iconFor(s) {
    if (s.product_type === 'service') return 'fas fa-concierge-bell';
    if (s.package_name) return 'fab fa-php';
    return 'fas fa-sync-alt';
  }
  formatDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  filtered() {
    let list = this.subs;
    if (this.filter === 'active') {
      list = list.filter(s => ['active', 'trialing', 'past_due'].includes(s.status));
    } else if (this.filter === 'cancelled') {
      list = list.filter(s => !['active', 'trialing', 'past_due'].includes(s.status));
    }
    const q = this.search.trim().toLowerCase();
    if (q) {
      list = list.filter(s => {
        var _s$package_name;
        return s.product_name.toLowerCase().includes(q) || ((_s$package_name = s.package_name) != null ? _s$package_name : '').toLowerCase().includes(q);
      });
    }
    return list;
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    const activeCount = this.subs.filter(s => ['active', 'trialing', 'past_due'].includes(s.status)).length;
    return m("div", {
      className: "MpSubs"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("header", {
      className: "MpSubs-header"
    }, m("div", {
      className: "MpSubs-headerTitle"
    }, m("h1", null, this.t('title')), m("span", {
      className: "MpSubs-count"
    }, activeCount, " ", this.t('active_count') || 'ativas'))), m("section", {
      className: "MpSubs-section"
    }, m("div", {
      className: "MpSubs-toolbar"
    }, m("div", {
      className: "MpSubs-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder') || 'Buscar assinaturas...',
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        m.redraw();
      }
    })), m("div", {
      className: "MpSubs-filters"
    }, [{
      k: 'all',
      label: this.t('filter_all') || 'Todas'
    }, {
      k: 'active',
      label: this.t('filter_active') || 'Ativas'
    }, {
      k: 'cancelled',
      label: this.t('filter_cancelled') || 'Canceladas'
    }].map(f => m("button", {
      type: "button",
      key: f.k,
      className: "MpSubs-filter ".concat(this.filter === f.k ? 'is-active' : ''),
      onclick: () => {
        this.filter = f.k;
        m.redraw();
      }
    }, f.label))), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary MpSubs-shopBtn"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja')), this.loading ? this.renderSkeleton() : list.length === 0 ? this.renderEmpty() : m("div", {
      className: "MpSubs-grid"
    }, list.map(s => this.renderCard(s)))));
  }
  renderCard(s) {
    const color = this.colorFor(s.product_name);
    const active = ['active', 'trialing', 'past_due'].includes(s.status);
    const revoked = !!s.license_revoked_at;
    const endDate = this.formatDate(s.current_period_end);
    return m("div", {
      className: "MpSubs-card",
      key: s.id
    }, m("div", {
      className: "MpSubs-cardHead"
    }, m("div", {
      className: "MpSubs-cardIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, s.product_image ? m("img", {
      src: "/assets/marketplace/".concat(s.product_image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: this.iconFor(s)
    })), m("div", {
      className: "MpSubs-cardMain"
    }, m("h3", {
      className: "MpSubs-cardTitle"
    }, s.product_name), m("div", {
      className: "MpSubs-cardChips"
    }, m("span", {
      className: "MpChip MpSubs-statusChip MpSubs-statusChip--".concat(this.statusClass(s.status))
    }, m("span", {
      className: "dot"
    }), this.t('status_' + s.status) || s.status), s.billing_cycle === 'monthly' && m("span", {
      className: "MpChip MpChip--sub"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('per_month_chip') || 'Mensal'), s.billing_cycle === 'yearly' && m("span", {
      className: "MpChip MpChip--sub"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('per_year_chip') || 'Anual'), s.is_one_time && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-infinity"
    }), " ", this.t('lifetime') || 'Acesso vitalício'), s.package_name && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fab fa-php"
    }), " Composer"), s.product_type === 'service' && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-concierge-bell"
    }), " ", this.t('type_service') || 'Serviço'))), m("div", {
      className: "MpSubs-cardPrice"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(s.price), !s.is_one_time && m("small", null, "/", s.billing_cycle === 'yearly' ? this.t('per_year') : this.t('per_month')))), revoked && s.can_regenerate && s.product_type !== 'service' && m("div", {
      className: "MpSubs-revokeBox"
    }, m("div", {
      className: "MpSubs-revokeBox-text"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("span", null, this.t('license_revoked_notice'))), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary MpBtn--small",
      onclick: () => this.regenerateLicense(s)
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('regenerate'))), m("div", {
      className: "MpSubs-cardFoot"
    }, m("div", {
      className: "MpSubs-cardFoot-info"
    }, s.is_one_time ?
    // One-time encerrado (cancelled/refunded/revoked): mostra a
    // data de encerramento igual às assinaturas recurring.
    !active && this.formatDate(s.ended_at) ? m("span", null, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('ended_on', {
      date: this.formatDate(s.ended_at)
    }) || this.formatDate(s.ended_at)) : m("span", null, m("i", {
      className: "fas fa-infinity"
    }), " ", this.t('lifetime_hint') || 'Acesso vitalício - sem renovação') : m('[', null, s.cancel_at_period_end && endDate && m("span", null, m("i", {
      className: "fas fa-clock"
    }), " ", this.t('ends_on', {
      date: endDate
    })), !s.cancel_at_period_end && active && endDate && m("span", null, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('renews_on', {
      date: endDate
    })), !active && endDate && m("span", null, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('ended_on', {
      date: endDate
    }) || endDate))), !s.is_one_time && active && !s.cancel_at_period_end && m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.cancel(s, false)
    }, m("i", {
      className: "fas fa-times"
    }), " ", this.t('cancel_at_period_end')), !s.is_one_time && active && s.cancel_at_period_end && m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary MpBtn--small",
      disabled: this.reactivating === s.id,
      onclick: () => this.reactivate(s)
    }, m("i", {
      className: this.reactivating === s.id ? 'fas fa-circle-notch fa-spin' : 'fas fa-redo'
    }), " ", this.t('reactivate') || 'Reativar'), s.is_one_time && s.order_id && m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.order.detail', {
        id: s.order_id
      }),
      config: m.route.link,
      className: "MpBtn MpBtn--ghost MpBtn--small"
    }, m("i", {
      className: "fas fa-receipt"
    }), " ", this.t('view_order') || 'Ver pedido')));
  }
  renderEmpty() {
    return m("div", {
      className: "MpSubs-empty"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), m("p", null, this.t('empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja'));
  }
  renderSkeleton() {
    return m("div", {
      className: "MpSubs-grid"
    }, [0, 1].map(i => m("div", {
      key: String(i),
      className: "MpSubs-cardSkel"
    }, m("div", {
      className: "MpSubs-skelHead"
    }, m("div", {
      className: "MpSubs-skelAvatar shimmer"
    }), m("div", {
      className: "MpSubs-skelBody"
    }, m("div", {
      className: "MpSubs-skelLine MpSubs-skelLine--lg shimmer"
    }), m("div", {
      className: "MpSubs-skelLine MpSubs-skelLine--sm shimmer"
    }))), m("div", {
      className: "MpSubs-skelLine MpSubs-skelLine--md shimmer"
    }))));
  }
  statusClass(s) {
    switch (s) {
      case 'active':
      case 'trialing':
        return 'paid';
      case 'past_due':
      case 'unpaid':
      case 'incomplete':
        return 'pending';
      default:
        return 'cancelled';
    }
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MySubscriptionsPage', MySubscriptionsPage);

/***/ },

/***/ "./src/forum/components/MyWishlistPage.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/MyWishlistPage.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MyWishlistPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");
/* harmony import */ var _utils_wishlist__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../utils/wishlist */ "./src/forum/utils/wishlist.ts");










/**
 * Página "Minha lista de desejos": grade dos produtos que o comprador salvou,
 * com link, preço atual e remover. Consome o mesmo endpoint que alimenta o
 * store; os cards seguem o shape padrão da loja.
 */
class MyWishlistPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "items", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "errored", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_4___default()(this.t('title')));
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.wishlist.' + k, vars);
  }
  async load() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.errored = false;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/my/wishlist');
      this.items = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.errored = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async remove(id) {
    const prev = this.items;
    // Remoção otimista da grade; o store faz o DELETE de fato.
    this.items = this.items.filter(p => Number(p.id) !== Number(id));
    m.redraw();
    try {
      await _utils_wishlist__WEBPACK_IMPORTED_MODULE_9__.wishlistStore.remove(id);
    } catch (_unused) {
      this.items = prev;
      m.redraw();
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('remove_failed'));
    }
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_8__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    return m("div", {
      className: "MpAccount MpWishlist"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("header", {
      className: "MpAccount-header"
    }, m("div", {
      className: "MpAccount-headerTitle"
    }, m("h1", null, this.t('title')), m("span", {
      className: "MpAccount-count"
    }, this.loading ? '' : this.items.length))), m("section", {
      className: "MpAccount-section"
    }, this.renderBody()));
  }
  renderBody() {
    if (this.loading) {
      return m("div", {
        className: "MpWishlist-loading"
      }, m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default()), null));
    }
    if (this.errored) {
      return m("div", {
        className: "MpWishlist-empty"
      }, m("i", {
        className: "fas fa-triangle-exclamation"
      }), m("p", null, this.t('load_error')), m("button", {
        type: "button",
        className: "MpBtn MpBtn--outline",
        onclick: () => this.load()
      }, this.t('retry')));
    }
    if (this.items.length === 0) {
      return m("div", {
        className: "MpWishlist-empty"
      }, m("i", {
        className: "far fa-heart"
      }), m("p", null, this.t('empty')), m("a", {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
        config: m.route.link,
        className: "MpBtn MpBtn--primary"
      }, this.t('browse')));
    }
    return m("div", {
      className: "MpWishlist-grid"
    }, this.items.map(p => this.renderCard(p)));
  }
  renderCard(p) {
    var _p$seller;
    const isFree = !!p.is_open_source;
    const href = flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.product', {
      id: p.id
    });
    return m("div", {
      className: "MpWishlist-card",
      key: p.id
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpWishlist-cardImg"
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: "fas fa-box-open"
    })), m("div", {
      className: "MpWishlist-cardBody"
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpWishlist-cardName"
    }, p.name), ((_p$seller = p.seller) == null ? void 0 : _p$seller.store_name) && m("div", {
      className: "MpWishlist-cardSeller"
    }, p.seller.store_name), m("div", {
      className: "MpWishlist-cardPrice"
    }, isFree ? this.t('free_price') : (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(p.price))), m("div", {
      className: "MpWishlist-cardActions"
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpBtn MpBtn--small MpBtn--primary"
    }, this.t('view')), m("button", {
      type: "button",
      className: "MpBtn MpBtn--small MpBtn--ghost",
      title: this.t('remove'),
      onclick: () => this.remove(p.id)
    }, m("i", {
      className: "fas fa-trash-alt"
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/MyWishlistPage', MyWishlistPage);

/***/ },

/***/ "./src/forum/components/OrderDetailPage.tsx"
/*!**************************************************!*\
  !*** ./src/forum/components/OrderDetailPage.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ OrderDetailPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_productUrl__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/productUrl */ "./src/common/utils/productUrl.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");
/* harmony import */ var _MpRefundRequestModal__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ./MpRefundRequestModal */ "./src/forum/components/MpRefundRequestModal.tsx");











class OrderDetailPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "order", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "refundRequests", []);
    /**
     * Estado do último fetch. `null` = sucesso ou ainda carregando;
     * `'not_found'` = backend respondeu 404 (pedido inexistente ou de outro
     * usuário); `'fetch_failed'` = falha de rede/5xx. UI usa pra mostrar
     * mensagens distintas em vez de cair na home page silenciosamente.
     */
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loadError", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "_loadStarted", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpOrderDetail-body';
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__.loginGuard)()) return;
    this._loadStarted = true;
    const id = m.route.param('id');
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.my_orders.title')));
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', "/marketplace/my/orders/".concat(id)).then(r => {
      var _this$order;
      this.order = r.data;
      this.loadError = null;
      if ((_this$order = this.order) != null && _this$order.reference) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_3___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.order.title_with_ref', {
          reference: this.order.reference
        })) || "Pedido ".concat(this.order.reference));
      }
      this.loading = false;
      m.redraw();
      this.loadRefundRequests(id);
    }).catch(err => {
      var _ref, _err$status, _err$xhr;
      const status = Number((_ref = (_err$status = err == null ? void 0 : err.status) != null ? _err$status : err == null || (_err$xhr = err.xhr) == null ? void 0 : _err$xhr.status) != null ? _ref : 0);
      this.loadError = status === 404 || status === 403 ? 'not_found' : 'fetch_failed';
      this.loading = false;
      m.redraw();
    });
  }
  loadRefundRequests(orderId) {
    if (!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_requests_enabled')) return;
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', "/marketplace/my/refund-requests?order_id=".concat(orderId)).then(r => {
      this.refundRequests = r.data || [];
      m.redraw();
    }).catch(() => {});
  }

  /** Calcula se o cliente ainda pode abrir solicitação (janela ativa, sem pendente). */
  canRequestRefund() {
    if (!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_requests_enabled')) {
      return {
        eligible: false
      };
    }
    if (!this.order || this.order.payment_status !== 'paid') {
      return {
        eligible: false,
        reason: 'not_paid'
      };
    }
    const window = Number(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_request_window_days') || 14);
    const startedAt = this.order.paid_at || this.order.created_at;
    if (!startedAt) return {
      eligible: false
    };
    const ms = Date.now() - new Date(startedAt).getTime();
    if (ms / 86400000 > window) return {
      eligible: false,
      reason: 'window_expired'
    };
    const hasPending = this.refundRequests.some(r => r.status === 'pending' && !r.order_item_id);
    if (hasPending) return {
      eligible: false,
      reason: 'pending'
    };
    return {
      eligible: true
    };
  }
  openRefundModal(orderItemId, productName) {
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_MpRefundRequestModal__WEBPACK_IMPORTED_MODULE_10__["default"], {
      orderId: this.order.id,
      orderItemId,
      productName,
      onSubmitted: () => this.loadRefundRequests(this.order.id)
    });
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.' + k, vars);
  }
  formatDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (!this._loadStarted && m.route.param('id')) {
      this._loadStarted = true;
      const id = m.route.param('id');
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.my_orders.title'));
      (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', "/marketplace/my/orders/".concat(id)).then(r => {
        var _this$order2;
        this.order = r.data;
        this.loadError = null;
        if ((_this$order2 = this.order) != null && _this$order2.reference) {
          flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle("Pedido ".concat(this.order.reference));
        }
        this.loading = false;
        m.redraw();
      }).catch(err => {
        var _ref2, _err$status2, _err$xhr2;
        const status = Number((_ref2 = (_err$status2 = err == null ? void 0 : err.status) != null ? _err$status2 : err == null || (_err$xhr2 = err.xhr) == null ? void 0 : _err$xhr2.status) != null ? _ref2 : 0);
        this.loadError = status === 404 || status === 403 ? 'not_found' : 'fetch_failed';
        this.loading = false;
        m.redraw();
      });
    }
    if (this.loading) return m("div", {
      className: "MpOrderDetail"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_5__["default"], {
      variant: "detail"
    }));
    if (!this.order) {
      const isFetchFailed = this.loadError === 'fetch_failed';
      const title = isFetchFailed ? this.t('order.load_failed_title') || 'Não conseguimos carregar o pedido' : this.t('order.not_found') || 'Pedido não encontrado.';
      const hint = isFetchFailed ? this.t('order.load_failed_hint') || 'Verifique sua conexão e tente recarregar a página.' : this.t('order.not_found_hint') || 'O pedido pode ter sido removido ou pertence a outra conta.';
      return m("div", {
        className: "MpOrderDetail"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m("div", {
        className: 'MpOrderDetail-notFound' + (isFetchFailed ? ' is-fetchFailed' : '')
      }, m("i", {
        className: isFetchFailed ? 'fas fa-cloud-rain' : 'fas fa-exclamation-triangle'
      }), m("p", null, m("strong", null, title)), m("p", {
        className: "MpOrderDetail-notFoundHint"
      }, hint), isFetchFailed && m("button", {
        type: "button",
        className: "MpBtn MpBtn--outline",
        onclick: () => location.reload()
      }, m("i", {
        className: "fas fa-sync-alt"
      }), " ", this.t('order.retry') || 'Tentar novamente')));
    }
    const o = this.order;
    const paid = o.payment_status === 'paid';
    const statusCls = paid ? 'paid' : o.payment_status === 'pending' ? 'pending' : 'cancelled';
    return m("div", {
      className: "MpOrderDetail"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_4__.MpNavHelper)(), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.orders'),
      config: m.route.link,
      className: "MpOrderDetail-back"
    }, m("i", {
      className: "fas fa-chevron-left"
    }), " ", this.t('order.back') || 'Voltar'), m("header", {
      className: "MpOrderDetail-hero"
    }, m("div", {
      className: "MpOrderDetail-heroMain"
    }, m("h1", null, this.t('order.title') || 'Pedido', " ", m("span", {
      className: "ref"
    }, "#", o.reference)), m("div", {
      className: "MpOrderDetail-heroMeta"
    }, o.created_at && m("span", null, m("i", {
      className: "far fa-calendar"
    }), " ", this.formatDate(o.created_at)), o.paid_at && paid && m("span", null, m("i", {
      className: "fas fa-check"
    }), ' ', this.t('order.paid_on', {
      date: this.formatDate(o.paid_at)
    }) || "Pago em ".concat(this.formatDate(o.paid_at))))), m("div", {
      className: "MpOrderDetail-heroStatus"
    }, m("span", {
      className: "MpChip MpOrders-statusChip MpOrders-statusChip--".concat(statusCls)
    }, m("span", {
      className: "dot"
    }), this.t('my_orders.status_' + o.payment_status) || o.payment_status), m("div", {
      className: "MpOrderDetail-total"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.total)))), m("div", {
      className: "MpOrderDetail-grid"
    }, m("main", {
      className: "MpOrderDetail-main"
    }, m("section", {
      className: "MpOrderDetail-section"
    }, m("h2", null, this.t('order.items') || 'Itens do pedido'), m("div", {
      className: "MpOrderDetail-items"
    }, o.items.map(it => this.renderItem(it, paid)))), (o.full_name || o.address1 || o.email) && m("section", {
      className: "MpOrderDetail-section"
    }, m("h2", null, this.t('order.billing') || 'Dados do cliente'), m("div", {
      className: "MpOrderDetail-billing"
    }, o.full_name && m("strong", null, o.full_name), o.email && m("div", null, o.email), o.phone && m("div", null, o.phone), o.address1 && m("div", {
      className: "MpOrderDetail-address"
    }, o.address1, o.address2 ? ', ' + o.address2 : '', m("br", null), o.city, " ", o.postcode && ' - ' + o.postcode, m("br", null), o.country)))), m("aside", {
      className: "MpOrderDetail-side"
    }, m("div", {
      className: "MpOrderDetail-summary"
    }, m("h3", null, this.t('checkout.summary') || 'Resumo'), m("div", {
      className: "MpOrderDetail-summary-row"
    }, m("span", null, this.t('cart.subtotal')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.subtotal))), Number(o.shipping_cost) > 0 && m("div", {
      className: "MpOrderDetail-summary-row"
    }, m("span", null, this.t('cart.shipping')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.shipping_cost))), Number(o.discount_total) > 0 && m("div", {
      className: "MpOrderDetail-summary-row"
    }, m("span", null, this.t('cart.discount') || 'Desconto'), m("strong", null, "\u2212", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.discount_total))), (() => {
      // Taxa de serviço = total − (subtotal + frete − desconto). Aparece
      // quando o repasse da taxa do Stripe é cobrado do comprador, para
      // não deixar a diferença Subtotal→Total sem explicação.
      const fee = Number(o.total) - (Number(o.subtotal) + Number(o.shipping_cost) - Number(o.discount_total || 0));
      return fee > 0.005 ? m("div", {
        className: "MpOrderDetail-summary-row"
      }, m("span", null, this.t('checkout.service_fee') || 'Taxa de serviço'), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(fee))) : null;
    })(), m("div", {
      className: "MpOrderDetail-summary-row MpOrderDetail-summary-row--total"
    }, m("span", null, this.t('cart.total')), m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.total)))), this.renderRefundBlock())));
  }
  renderRefundBlock() {
    if (!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_requests_enabled')) return null;
    const can = this.canRequestRefund();
    const list = this.refundRequests || [];
    if (!can.eligible && list.length === 0) return null;
    return m("div", {
      className: "MpOrderDetail-refund"
    }, m("h3", null, m("i", {
      className: "fas fa-undo-alt"
    }), " ", this.t('refund_request.section_title') || 'Reembolso'), list.length > 0 && m("ul", {
      className: "MpOrderDetail-refundList"
    }, list.map(r => m("li", {
      key: r.id,
      className: "MpOrderDetail-refundItem MpOrderDetail-refundItem--".concat(r.status)
    }, m("span", {
      className: "MpChip MpChip--".concat(r.status)
    }, this.t('refund_request.status_' + r.status) || r.status), m("small", null, this.formatDate(r.created_at)), r.admin_response && m("p", {
      className: "MpOrderDetail-refundResponse"
    }, r.admin_response)))), can.eligible && m("button", {
      type: "button",
      className: "MpBtn MpBtn--outline MpBtn--block",
      onclick: () => this.openRefundModal()
    }, m("i", {
      className: "fas fa-undo-alt"
    }), " ", this.t('refund_request.cta') || 'Solicitar reembolso'), !can.eligible && can.reason === 'window_expired' && list.length === 0 && m("p", {
      className: "helpText",
      style: {
        margin: 0
      }
    }, this.t('refund_request.window_expired') || 'O prazo para solicitar reembolso já passou.'));
  }
  renderItem(it, paid) {
    const color = this.colorFor(it.product_name || 'x');
    const href = (0,_common_utils_productUrl__WEBPACK_IMPORTED_MODULE_8__.productUrl)({
      id: it.product_id,
      package_name: it.package_name,
      slug: it.slug
    });
    return m("div", {
      className: "MpOrderDetail-item",
      key: it.id
    }, m("a", {
      href: href,
      config: m.route.link,
      className: "MpOrderDetail-item-head"
    }, m("div", {
      className: "MpOrderDetail-item-icon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, it.product_image ? m("img", {
      src: "/assets/marketplace/".concat(it.product_image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: it.is_service ? 'fas fa-concierge-bell' : it.is_composer ? 'fab fa-php' : it.product_type === 'digital' ? 'fas fa-cloud-download-alt' : 'fas fa-box'
    })), m("div", {
      className: "MpOrderDetail-item-body"
    }, m("div", {
      className: "MpOrderDetail-item-name"
    }, it.product_name), m("div", {
      className: "MpOrderDetail-item-meta"
    }, it.package_name && m("code", null, it.package_name), it.quantity > 1 && m("span", null, "\xD7 ", it.quantity), m("span", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(it.price)))), m("div", {
      className: "MpOrderDetail-item-price"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(it.price * it.quantity))), paid && this.renderItemAction(it));
  }
  renderItemAction(it) {
    if (it.is_course) {
      const href = it.course_id ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.course', {
        id: it.course_id
      }) : flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses');
      return m("div", {
        className: "MpOrderDetail-item-note MpOrderDetail-item-note--course"
      }, m("div", {
        className: "MpOrderDetail-item-note-text"
      }, m("i", {
        className: "fas fa-graduation-cap"
      }), m("div", null, m("strong", null, this.t('order.note_course_title') || 'Curso liberado'), m("small", null, this.t('order.note_course_hint') || 'Acesse as aulas a qualquer momento em Meus cursos.'))), m("a", {
        href: href,
        config: m.route.link,
        className: "MpBtn MpBtn--primary MpBtn--small"
      }, m("i", {
        className: "fas fa-play"
      }), " ", this.t('order.go_course') || 'Acessar curso'));
    }
    if (it.is_composer) {
      return m("div", {
        className: "MpOrderDetail-item-note MpOrderDetail-item-note--composer"
      }, m("div", {
        className: "MpOrderDetail-item-note-text"
      }, m("i", {
        className: "fab fa-php"
      }), m("div", null, m("strong", null, this.t('order.note_composer_title') || 'Entregue via Composer'), m("small", null, this.t('order.note_composer_hint') || 'Este produto é instalado via composer require. Não há download ZIP direto.'))), m("a", {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.packages'),
        config: m.route.link,
        className: "MpBtn MpBtn--primary MpBtn--small"
      }, m("i", {
        className: "fas fa-arrow-right"
      }), " ", this.t('order.go_packages') || 'Ver em Meus pacotes'));
    }
    if (it.is_service) {
      var _this$order3, _act$values;
      const act = (_this$order3 = this.order) == null ? void 0 : _this$order3.activation;
      const isActivated = (act == null ? void 0 : act.status) === 'activated';
      const hasValues = (act == null || (_act$values = act.values) == null ? void 0 : _act$values.length) > 0;

      // Ativado SEM values (admin marcou como ativado sem preencher fields):
      // mostra confirmação + a observação do admin (se houver), sem o bloco
      // de "dados de acesso". Sem isso, caía no fallback genérico ("verifique
      // seu e-mail") que confundia o cliente após a entrega.
      if (isActivated && !hasValues) {
        const notes = act == null ? void 0 : act.admin_notes;
        return m("div", {
          className: "MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--activated"
        }, m("div", {
          className: "MpOrderDetail-item-note-text"
        }, m("i", {
          className: "fas fa-check-circle"
        }), m("div", null, m("strong", null, this.t('order.activation_activated_title')), m("small", null, this.t('order.activation_activated_hint')))), notes && String(notes).trim() && m("div", {
          className: "MpActNote"
        }, m("div", {
          className: "MpActNote-head"
        }, m("i", {
          className: "fas fa-sticky-note"
        }), m("span", null, this.t('order.activation_admin_note_label') || 'Observação')), m("div", {
          className: "MpActNote-body"
        }, notes)));
      }
      if (isActivated && hasValues) {
        // Mostra APENAS a observação do admin no /my/orders/{id} — os
        // values (credenciais, IPs, etc.) não devem ser exibidos aqui
        // pra evitar exposição em prints/screen-share. Cliente acessa
        // os dados completos pelo e-mail de ativação ou área protegida.
        const notes = act == null ? void 0 : act.admin_notes;
        return m("div", {
          className: "MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--activated"
        }, m("div", {
          className: "MpOrderDetail-item-note-text"
        }, m("i", {
          className: "fas fa-check-circle"
        }), m("div", null, m("strong", null, this.t('order.activation_activated_title')), m("small", null, this.t('order.activation_activated_hint')))), notes && String(notes).trim() && m("div", {
          className: "MpActNote"
        }, m("div", {
          className: "MpActNote-head"
        }, m("i", {
          className: "fas fa-sticky-note"
        }), m("span", null, this.t('order.activation_admin_note_label') || 'Observação')), m("div", {
          className: "MpActNote-body"
        }, notes)));
      }
      if (act && !isActivated) {
        // Se for ativação MANUAL, deixa explícito no card que precisa
        // de intervenção do admin — sem isso o cliente fica achando
        // que algo falhou e abre ticket de suporte sem necessidade.
        if (it.manual_activation) {
          return m("div", {
            className: "MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--manual"
          }, m("div", {
            className: "MpOrderDetail-item-note-text"
          }, m("i", {
            className: "fas fa-bolt"
          }), m("div", null, m("strong", null, this.t('order.activation_manual_pending_title', {
            name: it.product_name
          }) || "Ativa\xE7\xE3o manual de \"".concat(it.product_name, "\" em andamento")), m("small", null, this.t('order.activation_manual_pending_hint') || 'Este serviço é ativado manualmente pela nossa equipe. Você receberá um e-mail com os dados de acesso assim que estiver pronto.'))));
        }
        return m("div", {
          className: "MpOrderDetail-item-note MpOrderDetail-item-note--service"
        }, m("div", {
          className: "MpOrderDetail-item-note-text"
        }, m("i", {
          className: "fas fa-clock"
        }), m("div", null, m("strong", null, this.t('order.activation_pending_title')), m("small", null, this.t('order.activation_pending_hint')))));
      }

      // Sem activation criada ainda, mas o produto exige ativação manual:
      // mostra a mesma mensagem (provedor pode estar processando o webhook
      // ou o cron de criação da activation). Cliente vê o mesmo aviso.
      if (!act && it.manual_activation) {
        return m("div", {
          className: "MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--manual"
        }, m("div", {
          className: "MpOrderDetail-item-note-text"
        }, m("i", {
          className: "fas fa-bolt"
        }), m("div", null, m("strong", null, this.t('order.activation_manual_pending_title', {
          name: it.product_name
        }) || "Ativa\xE7\xE3o manual de \"".concat(it.product_name, "\" em andamento")), m("small", null, this.t('order.activation_manual_pending_hint') || 'Este serviço é ativado manualmente pela nossa equipe. Você receberá um e-mail com os dados de acesso assim que estiver pronto.'))));
      }
      return m("div", {
        className: "MpOrderDetail-item-note MpOrderDetail-item-note--service"
      }, m("div", {
        className: "MpOrderDetail-item-note-text"
      }, m("i", {
        className: "fas fa-concierge-bell"
      }), m("div", null, m("strong", null, this.t('order.note_service_title')), m("small", null, this.t('order.note_service_hint')))));
    }
    if (it.can_download) {
      var _it$download_count, _it$download_limit;
      const isPool = !!it.is_pool;
      return m("div", {
        className: "MpOrderDetail-item-note MpOrderDetail-item-note--download"
      }, m("div", {
        className: "MpOrderDetail-item-note-text"
      }, m("i", {
        className: isPool ? 'fas fa-ticket-alt' : 'fas fa-cloud-download-alt'
      }), m("div", null, m("strong", null, isPool ? this.t('order.note_ticket_title') || 'Ingresso disponível' : this.t('order.note_download_title') || 'Download disponível'), m("small", null, isPool ? this.t('order.ticket_unlimited') || 'Acesso ilimitado via QR + link único' : ((_it$download_count = it.download_count) != null ? _it$download_count : 0) + '/' + (it.download_limit === 0 ? '∞' : (_it$download_limit = it.download_limit) != null ? _it$download_limit : 0) + ' ' + (this.t('order.downloads_used') || 'downloads usados')))), isPool ? m("a", {
        className: "MpBtn MpBtn--info MpBtn--small",
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/my/ticket/' + it.id,
        onclick: e => {
          e.preventDefault();
          m.route.set('/my/ticket/' + it.id);
        }
      }, m("i", {
        className: "fas fa-ticket-alt"
      }), " ", this.t('order.view_ticket') || 'Abrir ingresso') : m("a", {
        className: "MpBtn MpBtn--info MpBtn--small",
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + '/marketplace/download/' + it.id,
        target: "_blank",
        rel: "noopener"
      }, m("i", {
        className: "fas fa-download"
      }), " ", this.t('order.download') || 'Baixar'));
    }
    if (it.product_type === 'digital') {
      return m("div", {
        className: "MpOrderDetail-item-note MpOrderDetail-item-note--disabled"
      }, m("div", {
        className: "MpOrderDetail-item-note-text"
      }, m("i", {
        className: "fas fa-ban"
      }), m("div", null, m("strong", null, this.t('order.download_unavailable') || 'Download indisponível'), m("small", null, this.t('order.download_limit_reached') || 'Limite de downloads atingido.'))));
    }
    return null;
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/OrderDetailPage', OrderDetailPage);

/***/ },

/***/ "./src/forum/components/PackagesPage.tsx"
/*!***********************************************!*\
  !*** ./src/forum/components/PackagesPage.tsx ***!
  \***********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PackagesPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");










class PackagesPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "packages", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "tokens", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "creating", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "newName", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "lastToken", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "showSetup", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "_loadStarted", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "_disabled", false);
  }
  oninit(vnode) {
    var _app$forum;
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpComposer-body';

    // Defesa em profundidade: se admin desligou o tipo Composer, manda
    // pro hub. PHP route já não existe nesse caso (404 nativo em URL
    // direta); JS guard cobre o caso de cache antigo do cliente.
    if (!((_app$forum = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().forum)) != null && _app$forum.attribute('marketplace_composer_enabled'))) {
      this._disabled = true;
      setTimeout(() => m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.account')), 0);
      return;
    }
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.packages.title')));
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__.loginGuard)()) return;
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _p$data, _t$data;
      const _await$Promise$all = await Promise.all([(0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', '/marketplace/my/packages'), (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', '/marketplace/my/tokens')]),
        _await$Promise$all2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_await$Promise$all, 2),
        p = _await$Promise$all2[0],
        t = _await$Promise$all2[1];
      this.packages = (_p$data = p.data) != null ? _p$data : [];
      this.tokens = (_t$data = t.data) != null ? _t$data : [];
    } catch (_unused) {
      this.packages = [];
      this.tokens = [];
    }
    this.loading = false;
    m.redraw();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.packages.' + k, vars);
  }
  get repositoryUrl() {
    const forumUrl = flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('baseUrl') || window.location.origin;
    return forumUrl.replace(/\/$/, '') + '/api/marketplace/composer';
  }
  get authHost() {
    const forumUrl = flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('baseUrl') || window.location.origin;
    return new URL(forumUrl).host;
  }
  filteredPackages() {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.packages;
    return this.packages.filter(p => p.package_name.toLowerCase().includes(q) || p.product_name.toLowerCase().includes(q));
  }
  async createToken() {
    if (this.creating) return;
    this.creating = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', '/marketplace/my/tokens', {
        name: this.newName || 'Composer'
      });
      this.lastToken = r.data.token;
      this.newName = '';
      await this.load();
    } catch (_unused2) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('create_error'));
    } finally {
      this.creating = false;
      m.redraw();
    }
  }
  async revokeToken(id) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_3__.confirmAsync)({
      title: this.t('revoke_title') || 'Revogar token',
      message: this.t('revoke_confirm'),
      confirmLabel: this.t('revoke_action') || 'Revogar',
      danger: true
    });
    if (!ok) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('DELETE', "/marketplace/my/tokens/".concat(id));
      await this.load();
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('revoked'));
    } catch (_unused3) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('revoke_error'));
    }
  }
  async regenerateLicense(pkg) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_3__.confirmAsync)({
      title: this.t('regenerate_title') || 'Gerar nova licença',
      message: this.t('regenerate_confirm'),
      confirmLabel: this.t('regenerate_action') || 'Gerar nova'
    });
    if (!ok) return;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', "/marketplace/licenses/".concat(pkg.license_scope, "/").concat(pkg.license_id, "/regenerate"));
      pkg.license_key = r.data.license_key;
      pkg.license_revoked_at = null;
      pkg.can_regenerate = false;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('regenerated'));
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'regenerate_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t(code));
    } finally {
      m.redraw();
    }
  }
  copy(text) {
    var _navigator$clipboard;
    (_navigator$clipboard = navigator.clipboard) == null || _navigator$clipboard.writeText(text).then(() => {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('copied'));
    });
  }
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  view() {
    if (this._disabled) return null;
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_9__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filteredPackages();
    const activeToken = this.tokens.find(t => !t.revoked_at);
    return m("div", {
      className: "MpComposer"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("header", {
      className: "MpComposer-header"
    }, m("div", {
      className: "MpComposer-headerTitle"
    }, m("h1", null, this.t('title')), m("span", {
      className: "MpComposer-count"
    }, this.packages.length, " ", this.t('packages_count') || 'pacotes')), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary",
      onclick: () => {
        this.showSetup = !this.showSetup;
        m.redraw();
      }
    }, m("i", {
      className: "fas ".concat(this.showSetup ? 'fa-times' : 'fa-cog')
    }), ' ', this.showSetup ? this.t('hide_setup') || 'Fechar' : this.t('show_setup') || 'Configurar Composer')), this.showSetup && this.renderSetup(activeToken), m("section", {
      className: "MpComposer-section"
    }, m("div", {
      className: "MpComposer-searchWrap"
    }, m("i", {
      className: "fas fa-search"
    }), m("input", {
      type: "text",
      placeholder: this.t('search_placeholder'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        m.redraw();
      }
    })), this.loading ? this.renderSkeleton() : list.length === 0 ? this.renderEmpty() : m("div", {
      className: "MpComposer-grid"
    }, list.map(p => this.renderCard(p)))), !this.loading && this.renderTokens());
  }
  renderCard(p) {
    const color = this.colorFor(p.package_name);
    const revoked = !!p.license_revoked_at;
    return m("div", {
      className: "MpComposer-card",
      key: p.id
    }, m("div", {
      className: "MpComposer-cardHead"
    }, m("div", {
      className: "MpComposer-cardIcon",
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, p.product_image ? m("img", {
      src: "/assets/marketplace/".concat(p.product_image),
      alt: "",
      loading: "lazy"
    }) : m("i", {
      className: "fab fa-php"
    })), m("div", {
      className: "MpComposer-cardMain"
    }, m("h3", {
      className: "MpComposer-cardTitle"
    }, p.product_name), m("div", {
      className: "MpComposer-cardChips"
    }, m("code", {
      className: "MpComposer-pkgName"
    }, p.package_name), p.version && m("span", {
      className: "MpChip"
    }, m("i", {
      className: "fas fa-code-branch"
    }), " ", p.version), p.license_kind && !revoked && this.renderBillingChip(p), revoked && m("span", {
      className: "MpChip MpChip--revoked"
    }, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('license_revoked')))), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.copy("composer require ".concat(p.package_name)),
      title: this.t('copy_require')
    }, m("i", {
      className: "fas fa-copy"
    }), " require")), p.license_key && !revoked && m("div", {
      className: "MpComposer-license"
    }, m("i", {
      className: "fas fa-key"
    }), m("code", {
      onclick: () => this.copy(p.license_key),
      title: this.t('copy_license')
    }, p.license_key), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--tiny",
      onclick: () => this.copy(p.license_key)
    }, m("i", {
      className: "fas fa-copy"
    }))), revoked && m("div", {
      className: "MpComposer-licenseRevoked"
    }, m("div", {
      className: "MpComposer-licenseRevoked-text"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("span", null, this.t('license_revoked_hint') || 'Chave revogada pelo administrador.')), p.can_regenerate && m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary MpBtn--small",
      onclick: () => this.regenerateLicense(p)
    }, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('regenerate') || 'Gerar nova chave')), m("div", {
      className: "MpComposer-cardFoot"
    }, m("span", null, m("i", {
      className: "fas fa-receipt"
    }), " ", p.order_reference), p.package_name && m("span", {
      className: "MpComposer-cardFoot-meta"
    }, m("i", {
      className: "fab fa-php"
    }), " via Composer")));
  }
  renderBillingChip(p) {
    var _p$billing_cycle;
    // Mostra "Mensal", "Anual" ou "Vitalícia" baseado no billing_cycle real,
    // não mais um label genérico "Licença mensal/anual".
    const cycle = (_p$billing_cycle = p.billing_cycle) != null ? _p$billing_cycle : 'one_time';
    if (cycle === 'monthly') {
      return m("span", {
        className: "MpChip MpChip--sub"
      }, m("i", {
        className: "fas fa-sync-alt"
      }), " ", this.t('billing_monthly') || 'Mensal');
    }
    if (cycle === 'yearly') {
      return m("span", {
        className: "MpChip MpChip--sub"
      }, m("i", {
        className: "fas fa-sync-alt"
      }), " ", this.t('billing_yearly') || 'Anual');
    }
    return m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fas fa-infinity"
    }), " ", this.t('billing_lifetime') || 'Vitalícia');
  }
  renderSetup(activeToken) {
    var _this$packages$;
    const tokenSample = this.lastToken || (activeToken ? '<seu-token>' : '<crie-um-token-abaixo>');
    const composerCli = "composer config repositories.".concat(this.authHost.split('.')[0], " composer ").concat(this.repositoryUrl, "\ncomposer config --auth http-basic.").concat(this.authHost, " token ").concat(tokenSample);
    const composerJson = "\"repositories\": [\n  {\n    \"type\": \"composer\",\n    \"url\": \"".concat(this.repositoryUrl, "\"\n  }\n]");
    const authJson = "{\n  \"http-basic\": {\n    \"".concat(this.authHost, "\": {\n      \"username\": \"token\",\n      \"password\": \"").concat(tokenSample, "\"\n    }\n  }\n}");
    return m("section", {
      className: "MpComposer-setup"
    }, m("div", {
      className: "MpComposer-setupHead"
    }, m("div", null, m("h2", null, this.t('setup') || 'Configuração do Composer'), m("p", null, this.t('setup_hint') || 'Siga os 3 passos no seu servidor ou projeto local.'))), m("div", {
      className: "MpComposer-setupEm"
    }, m("i", {
      className: "fas fa-plug"
    }), m("div", null, m("strong", null, this.t('setup_em_title') || 'Prefere usar o Flarum Extension Manager?'), m("p", null, this.t('setup_em_hint') || 'Você pode registrar este repositório direto no admin do seu Flarum em Extensões → Ajustes (Extension Manager). Cole a URL do repositório e o token abaixo e o EM cuida do composer.json/auth.json automaticamente.'))), m("div", {
      className: "MpComposer-setupStep"
    }, m("div", {
      className: "MpComposer-setupStep-head"
    }, m("strong", null, m("span", {
      className: "MpComposer-stepNum"
    }, "1"), " ", this.t('setup_step1') || 'Registre o repositório (CLI)'), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.copy(composerCli)
    }, m("i", {
      className: "fas fa-copy"
    }), " ", this.t('copy') || 'Copiar')), m("pre", null, composerCli), m("small", null, this.t('setup_step1_hint'))), m("div", {
      className: "MpComposer-setupStep"
    }, m("div", {
      className: "MpComposer-setupStep-head"
    }, m("strong", null, m("span", {
      className: "MpComposer-stepNum"
    }, "2"), " ", this.t('setup_step2') || 'Ou edite manualmente')), m("div", {
      className: "MpComposer-setupPair"
    }, m("div", null, m("div", {
      className: "MpComposer-setupSubhead"
    }, "composer.json"), m("pre", null, composerJson), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.copy(composerJson)
    }, m("i", {
      className: "fas fa-copy"
    }), " ", this.t('copy') || 'Copiar')), m("div", null, m("div", {
      className: "MpComposer-setupSubhead"
    }, "auth.json"), m("pre", null, authJson), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.copy(authJson)
    }, m("i", {
      className: "fas fa-copy"
    }), " ", this.t('copy') || 'Copiar')))), m("div", {
      className: "MpComposer-setupStep"
    }, m("div", {
      className: "MpComposer-setupStep-head"
    }, m("strong", null, m("span", {
      className: "MpComposer-stepNum"
    }, "3"), " ", this.t('setup_step3') || 'Instale o pacote')), m("pre", null, "composer require ", ((_this$packages$ = this.packages[0]) == null ? void 0 : _this$packages$.package_name) || 'vendor/pacote')));
  }
  renderTokens() {
    const active = this.tokens.filter(t => !t.revoked_at);
    const revoked = this.tokens.filter(t => t.revoked_at);
    return m("section", {
      className: "MpComposer-section"
    }, m("div", {
      className: "MpComposer-sectionHead"
    }, m("h2", null, this.t('tokens') || 'Tokens de acesso'), m("span", {
      className: "MpComposer-count"
    }, active.length, " ", this.t('tokens_active') || 'ativos')), m("p", {
      className: "MpComposer-sectionHint"
    }, this.t('tokens_hint')), this.lastToken && m("div", {
      className: "MpComposer-newToken"
    }, m("div", {
      className: "MpComposer-newToken-text"
    }, m("strong", null, this.t('new_token_title')), m("small", null, this.t('new_token_hint'))), m("code", null, this.lastToken), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary MpBtn--small",
      onclick: () => this.copy(this.lastToken)
    }, m("i", {
      className: "fas fa-copy"
    }), " ", this.t('copy')), m("button", {
      type: "button",
      className: "MpComposer-newToken-close",
      onclick: () => {
        this.lastToken = null;
        m.redraw();
      },
      title: this.t('dismiss')
    }, m("i", {
      className: "fas fa-times"
    }))), m("div", {
      className: "MpComposer-createToken"
    }, m("input", {
      className: "MpComposer-input",
      placeholder: this.t('token_name_placeholder'),
      value: this.newName,
      oninput: e => {
        this.newName = e.target.value;
        m.redraw();
      }
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7___default()), {
      className: "MpBtn MpBtn--primary",
      loading: this.creating,
      onclick: () => this.createToken()
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('create_token'))), active.length > 0 && m("div", {
      className: "MpComposer-tokenList"
    }, active.map(t => m("div", {
      className: "MpComposer-tokenRow",
      key: t.id
    }, m("div", {
      className: "MpComposer-tokenInfo"
    }, m("strong", null, t.name), m("code", null, t.preview)), m("div", {
      className: "MpComposer-tokenMeta"
    }, m("small", null, m("i", {
      className: "fas fa-clock"
    }), ' ', t.last_used_at ? new Date(t.last_used_at).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo'
    }) : '-'), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.revokeToken(t.id)
    }, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('revoke')))))), revoked.length > 0 && m("details", {
      className: "MpComposer-revokedList"
    }, m("summary", null, this.t('revoked_n', {
      count: revoked.length
    })), m("div", {
      className: "MpComposer-tokenList"
    }, revoked.map(t => m("div", {
      className: "MpComposer-tokenRow is-revoked",
      key: t.id
    }, m("div", {
      className: "MpComposer-tokenInfo"
    }, m("strong", null, t.name), m("code", null, t.preview)), m("small", null, t.revoked_at && new Date(t.revoked_at).toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo'
    })))))));
  }
  renderSkeleton() {
    return m("div", {
      className: "MpComposer-grid"
    }, [0, 1, 2].map(i => m("div", {
      key: String(i),
      className: "MpComposer-cardSkel"
    }, m("div", {
      className: "MpComposer-skelAvatar shimmer"
    }), m("div", {
      className: "MpComposer-skelBody"
    }, m("div", {
      className: "MpComposer-skelLine MpComposer-skelLine--lg shimmer"
    }), m("div", {
      className: "MpComposer-skelLine MpComposer-skelLine--sm shimmer"
    }), m("div", {
      className: "MpComposer-skelLine MpComposer-skelLine--md shimmer"
    })))));
  }
  renderEmpty() {
    return m("div", {
      className: "MpComposer-empty"
    }, m("i", {
      className: "fab fa-php"
    }), m("p", null, this.t('empty')), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-store"
    }), " ", this.t('go_shop') || 'Ir à loja'));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PackagesPage', PackagesPage);

/***/ },

/***/ "./src/forum/components/PlanActivatedNotification.tsx"
/*!************************************************************!*\
  !*** ./src/forum/components/PlanActivatedNotification.tsx ***!
  \************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlanActivatedNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "seu plano foi ativado". O subject e o proprio
 * destinatario (User); o nome do plano vem de content() (data) para montar o
 * texto e o excerpt.
 */
class PlanActivatedNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-circle-check';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.plans');
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.plan_activated', {
      plan: data.plan_name
    });
  }
  excerpt() {
    var _plan_name, _this$attrs$notificat;
    return (_plan_name = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.plan_name) != null ? _plan_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PlanActivatedNotification', PlanActivatedNotification);

/***/ },

/***/ "./src/forum/components/PlanCancelledNotification.tsx"
/*!************************************************************!*\
  !*** ./src/forum/components/PlanCancelledNotification.tsx ***!
  \************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlanCancelledNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "seu plano foi cancelado". O subject e o proprio
 * destinatario (User); o nome do plano vem de content() (data) para montar o
 * texto e o excerpt.
 */
class PlanCancelledNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-circle-xmark';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.plans');
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.plan_cancelled', {
      plan: data.plan_name
    });
  }
  excerpt() {
    var _plan_name, _this$attrs$notificat;
    return (_plan_name = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.plan_name) != null ? _plan_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PlanCancelledNotification', PlanCancelledNotification);

/***/ },

/***/ "./src/forum/components/PlanExpiringNotification.tsx"
/*!***********************************************************!*\
  !*** ./src/forum/components/PlanExpiringNotification.tsx ***!
  \***********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlanExpiringNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "seu plano vai expirar". O subject e o proprio
 * destinatario (User); o nome do plano e os dias restantes vem de content()
 * (data) para montar o texto e o excerpt.
 */
class PlanExpiringNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-clock';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.subscriptions');
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.plan_expiring', {
      plan: data.plan_name,
      days: data.days
    });
  }
  excerpt() {
    var _plan_name, _this$attrs$notificat;
    return (_plan_name = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.plan_name) != null ? _plan_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PlanExpiringNotification', PlanExpiringNotification);

/***/ },

/***/ "./src/forum/components/PlanSubscribedAdminNotification.tsx"
/*!******************************************************************!*\
  !*** ./src/forum/components/PlanSubscribedAdminNotification.tsx ***!
  \******************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlanSubscribedAdminNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "alguem assinou um plano" para a equipe (admins +
 * vendedor). O subject e o proprio destinatario (User); o nome do assinante e do
 * plano vem de content() (data) para montar o texto e o excerpt.
 */
class PlanSubscribedAdminNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-user-plus';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.plans');
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.plan_subscribed_admin', {
      subscriber: data.subscriber,
      plan: data.plan_name
    });
  }
  excerpt() {
    var _plan_name, _this$attrs$notificat;
    return (_plan_name = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.plan_name) != null ? _plan_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PlanSubscribedAdminNotification', PlanSubscribedAdminNotification);

/***/ },

/***/ "./src/forum/components/PlansPage.tsx"
/*!********************************************!*\
  !*** ./src/forum/components/PlansPage.tsx ***!
  \********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlansPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");










/**
 * Pagina publica de planos (tiers). Cada plano e um produto que concede um
 * grupo do Flarum e/ou dispara acoes; o admin define preco e ciclo (mensal ou
 * unico). Assinar adiciona ao carrinho e leva ao checkout.
 */
class PlansPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "plans", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "adding", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "billing", 'monthly');
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpPlansPage';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_5___default()(this.t('title')));
    this.fetch();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.plans.' + k, vars);
  }
  async fetch() {
    this.loading = true;
    this.error = false;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_7__.api)('GET', '/marketplace/plans');
      this.plans = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.error = true;
      console.warn('[marketplace plans] fetch failed:', e);
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  featureList(p) {
    const f = p.features;
    if (Array.isArray(f)) return f.filter(Boolean).map(String);
    if (typeof f === 'string') return f.split('\n').map(s => s.trim()).filter(Boolean);
    return [];
  }
  cycleLabel(p) {
    if (p.billing_cycle === 'monthly') return this.t('per_month') || '/mes';
    if (p.billing_cycle === 'yearly') return this.t('per_year') || '/ano';
    return this.t('one_time') || 'pagamento unico';
  }

  /** Algum plano oferece preço anual? Só então o toggle Mensal/Anual aparece. */
  hasAnnual() {
    return this.plans.some(p => {
      var _p$price_yearly;
      return ((_p$price_yearly = p.price_yearly) != null ? _p$price_yearly : 0) > 0;
    });
  }

  /** Maior desconto anual entre os planos (para o selo "-X%"). */
  savingsPct() {
    let best = 0;
    for (const p of this.plans) {
      var _p$price_yearly2;
      if (((_p$price_yearly2 = p.price_yearly) != null ? _p$price_yearly2 : 0) > 0 && p.price > 0) {
        const pct = Math.round((1 - p.price_yearly / 12 / p.price) * 100);
        if (pct > best) best = pct;
      }
    }
    return best;
  }

  /** Valor exibido conforme o ciclo escolhido (anual mostra o equivalente mensal). */
  displayAmount(p) {
    var _p$price_yearly3;
    if (this.billing === 'annual' && ((_p$price_yearly3 = p.price_yearly) != null ? _p$price_yearly3 : 0) > 0) return p.price_yearly / 12;
    return p.price;
  }

  /** Sufixo do preço (/mês, /ano ou único). */
  displayPeriod(p) {
    var _p$price_yearly4;
    if (p.billing_cycle === 'one_time') return this.t('one_time') || 'pagamento unico';
    if (this.billing === 'annual' && ((_p$price_yearly4 = p.price_yearly) != null ? _p$price_yearly4 : 0) > 0) return this.t('per_month') || '/mes';
    return this.cycleLabel(p);
  }

  /** Nota sob o preço: cobrado mensal/anualmente ou "para sempre" (grátis). */
  billNote(p) {
    var _p$price_yearly5, _p$price_yearly6;
    if (p.billing_cycle === 'one_time') return '';
    if (p.price === 0 && !((_p$price_yearly5 = p.price_yearly) != null ? _p$price_yearly5 : 0)) return this.t('bill_forever') || '';
    if (this.billing === 'annual' && ((_p$price_yearly6 = p.price_yearly) != null ? _p$price_yearly6 : 0) > 0) return this.t('billed_annually') || '';
    return this.t('billed_monthly') || '';
  }
  async subscribe(p) {
    this.adding = p.id;
    m.redraw();
    try {
      await _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_9__.cartStore.add(p.id, 1);
      m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.checkout'));
    } catch (err) {
      var _err$response$error, _err$response;
      const code = (_err$response$error = err == null || (_err$response = err.response) == null ? void 0 : _err$response.error) != null ? _err$response$error : '';
      if (code === 'already_owned') {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'warning'
        }, this.t('already_have') || 'Voce ja tem este plano.');
      } else {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'error'
        }, this.t('add_error') || 'Nao foi possivel iniciar a assinatura.');
      }
    } finally {
      this.adding = null;
      m.redraw();
    }
  }

  /** Tier em destaque ("Mais popular"): o do meio quando há 3+ planos. */
  featuredIndex() {
    return this.plans.length >= 3 ? Math.floor(this.plans.length / 2) : -1;
  }
  view() {
    const hasPlans = !this.loading && !this.error && this.plans.length > 0;
    const featured = this.featuredIndex();
    return m("div", {
      className: "MpShop MpPlansPage"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_6__.MpNavHelper)(), m("section", {
      className: "MpPlans"
    }, m("header", {
      className: "MpPlans-head"
    }, m("span", {
      className: "MpPlans-eyebrow"
    }, this.t('eyebrow')), m("h1", {
      className: "MpPlans-title"
    }, this.t('title')), m("p", {
      className: "MpPlans-sub"
    }, this.t('subtitle')), hasPlans && this.hasAnnual() && this.renderBillingToggle()), this.loading ? m("div", {
      className: "MpPlans-grid"
    }, [0, 1, 2].map(i => m("div", {
      className: "MpPlan MpPlan--skeleton",
      key: i
    }, m("div", {
      className: "MpSkel MpSkel--title"
    }), m("div", {
      className: "MpSkel MpSkel--line MpSkel--short"
    }), m("div", {
      className: "MpSkel MpSkel--price"
    }), m("div", {
      className: "MpSkel MpSkel--cta"
    }), m("div", {
      className: "MpSkel MpSkel--line"
    }), m("div", {
      className: "MpSkel MpSkel--line"
    }), m("div", {
      className: "MpSkel MpSkel--line MpSkel--short"
    })))) : this.error ? m("div", {
      className: "MpPlans-empty"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("p", null, this.t('load_error') || 'Nao foi possivel carregar os planos.'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => this.fetch()
    }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('core.lib.error.try_again'))) : this.plans.length === 0 ? m("div", {
      className: "MpPlans-empty"
    }, m("i", {
      className: "fas fa-layer-group"
    }), m("p", null, this.t('empty') || 'Nenhum plano disponivel.')) : m("div", {
      className: 'MpPlans-grid MpPlans-grid--n' + Math.min(this.plans.length, 4)
    }, this.plans.map((p, i) => this.renderCard(p, i === featured))), hasPlans && m("p", {
      className: "MpPlans-foot"
    }, m("i", {
      className: "fas fa-lock"
    }), " ", this.t('secure_note'))));
  }
  renderBillingToggle() {
    const save = this.savingsPct();
    return m("div", {
      className: 'MpPlans-toggle' + (this.billing === 'annual' ? ' is-annual' : '')
    }, m("span", {
      className: "MpPlans-toggleThumb"
    }), m("button", {
      className: 'MpPlans-toggleBtn' + (this.billing === 'monthly' ? ' is-active' : ''),
      onclick: () => this.billing = 'monthly'
    }, this.t('billing_monthly')), m("button", {
      className: 'MpPlans-toggleBtn' + (this.billing === 'annual' ? ' is-active' : ''),
      onclick: () => this.billing = 'annual'
    }, this.t('billing_annual'), save > 0 && m("span", {
      className: "MpPlans-save"
    }, "-", save, "%")));
  }
  ctaLabel(p) {
    if (p.is_current) return this.t('current') || 'Plano atual';
    if (p.billing_cycle === 'one_time') return this.t('buy') || 'Comprar';
    return this.t('subscribe') || 'Assinar';
  }
  renderCard(p, featured) {
    const features = this.featureList(p);
    const note = this.billNote(p);
    const price = (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoneyParts)(this.displayAmount(p));
    const cls = 'MpPlan' + (featured ? ' is-featured' : '') + (p.is_current ? ' is-current' : '');
    return m("article", {
      className: cls,
      key: p.id
    }, featured && m("span", {
      className: "MpPlan-badge"
    }, this.t('popular') || 'Mais popular'), m("span", {
      className: "MpPlan-name"
    }, p.name), p.description && m("p", {
      className: "MpPlan-tagline"
    }, p.description), m("div", {
      className: "MpPlan-price"
    }, m("span", {
      className: "MpPlan-currency"
    }, price.symbol), m("span", {
      className: "MpPlan-amount"
    }, price.value), m("span", {
      className: "MpPlan-period"
    }, this.displayPeriod(p))), m("p", {
      className: "MpPlan-billnote"
    }, note), m("button", {
      className: "MpPlan-cta",
      disabled: p.is_current || this.adding === p.id,
      onclick: () => this.subscribe(p)
    }, this.adding === p.id ? m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), {
      display: "inline",
      size: "small"
    }) : this.ctaLabel(p)), features.length > 0 && m("ul", {
      className: "MpPlan-features"
    }, features.map((f, i) => m("li", {
      key: i
    }, m("i", {
      className: "fas fa-check"
    }), " ", f))), p.grants_group && m("div", {
      className: "MpPlan-grants"
    }, m("i", {
      className: "fas fa-user-shield"
    }), " ", this.t('grants', {
      group: p.grants_group
    }) || p.grants_group));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PlansPage', PlansPage);

/***/ },

/***/ "./src/forum/components/PriceDropNotification.tsx"
/*!********************************************************!*\
  !*** ./src/forum/components/PriceDropNotification.tsx ***!
  \********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PriceDropNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");




/**
 * Alerta "um produto da sua lista de desejos baixou de preço". O subject é o
 * próprio destinatário (User); nome e preço novo vêm de content() (data). Leva
 * ao produto para aproveitar a queda.
 */
class PriceDropNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-tags';
  }
  href() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.product', {
      id: data.product_id
    });
  }
  content() {
    var _ref2;
    const data = (_ref2 = this.attrs.notification.content()) != null ? _ref2 : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.price_drop', {
      product: data.product_name,
      price: (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)(data.new_price)
    });
  }
  excerpt() {
    var _ref3;
    const data = (_ref3 = this.attrs.notification.content()) != null ? _ref3 : {};
    return (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_2__.formatMoney)(data.new_price);
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/PriceDropNotification', PriceDropNotification);

/***/ },

/***/ "./src/forum/components/ProductBumpedPost.tsx"
/*!****************************************************!*\
  !*** ./src/forum/components/ProductBumpedPost.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductBumpedPost)
/* harmony export */ });
/* harmony import */ var flarum_forum_components_EventPost__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/components/EventPost */ "flarum/forum/components/EventPost");
/* harmony import */ var flarum_forum_components_EventPost__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_EventPost__WEBPACK_IMPORTED_MODULE_0__);


/**
 * Marcador de evento na thread: o anúncio (produto vinculado) foi renovado/subido.
 * Renderizado quando o post tem type 'marketplaceProductBumped'.
 */
class ProductBumpedPost extends (flarum_forum_components_EventPost__WEBPACK_IMPORTED_MODULE_0___default()) {
  icon() {
    return 'fas fa-arrow-up';
  }
  descriptionKey() {
    return 'ramon-marketplace.forum.post.bumped';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ProductBumpedPost', ProductBumpedPost);

/***/ },

/***/ "./src/forum/components/ProductPage.tsx"
/*!**********************************************!*\
  !*** ./src/forum/components/ProductPage.tsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_cartAddFeedback__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ../../common/utils/cartAddFeedback */ "./src/common/utils/cartAddFeedback.ts");
/* harmony import */ var _WishlistButton__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./WishlistButton */ "./src/forum/components/WishlistButton.tsx");
/* harmony import */ var _ReportProductModal__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ./ReportProductModal */ "./src/forum/components/ReportProductModal.tsx");
/* harmony import */ var flarum_forum_components_LogInModal__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! flarum/forum/components/LogInModal */ "flarum/forum/components/LogInModal");
/* harmony import */ var flarum_forum_components_LogInModal__WEBPACK_IMPORTED_MODULE_14___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_LogInModal__WEBPACK_IMPORTED_MODULE_14__);















class ProductPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_4___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "product", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "reviews", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "reviewMeta", {
      average: 0,
      total: 0
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "qty", 1);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "myRating", 5);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "myComment", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "submittingReview", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "tab", 'overview');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "readmeHtml", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "readmeLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "readmeLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "clVersions", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "clTotal", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "clOffset", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "clLimit", 2);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "clLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "clLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "lightboxIndex", null);
    // Estado pulse após "Adicionar ao carrinho": muda label/ícone por
    // ~1.4s então volta — feedback de que a ação foi confirmada.
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "justAddedToCart", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "justAddedTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "reactivating", false);
    // Ciclo escolhido pelo cliente (mensal × anual). Inicializado em load()
    // baseado no billing_cycle do produto. Só usado quando has_dual_billing.
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "selectedCycle", 'monthly');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "selectedLicense", 'regular');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "coursePreviewUrl", undefined);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "coursePlaying", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpProduct-body';
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().mpProductType) = null;
    this.load();
  }
  onremove(vnode) {
    super.onremove(vnode);
    document.body.style.overflow = '';
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().mpProductType) = null;
    if (this.justAddedTimer) clearTimeout(this.justAddedTimer);
  }
  async reactivateSubscription(p) {
    if (this.reactivating || !p.existing_subscription_id) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_3__.confirmAsync)({
      title: this.t('product.reactivate_title') || 'Reativar assinatura',
      message: this.t('product.confirm_reactivate') || 'Reativar a assinatura? Ela vai voltar a renovar normalmente.',
      confirmLabel: this.t('product.reactivate_action') || 'Reativar'
    });
    if (!ok) return;
    this.reactivating = true;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', "/marketplace/my/subscriptions/".concat(p.existing_subscription_id, "/reactivate"));
      p.subscription_cancelling = false;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('product.reactivated') || 'Assinatura reativada');
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'reactivate_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('product.' + code) || this.t('product.reactivate_error') || 'Não foi possível reativar');
    } finally {
      this.reactivating = false;
      m.redraw();
    }
  }
  reportProduct(productId) {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show((flarum_forum_components_LogInModal__WEBPACK_IMPORTED_MODULE_14___default()));
      return;
    }
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show(_ReportProductModal__WEBPACK_IMPORTED_MODULE_13__["default"], {
      productId
    });
  }
  async addToCart(productId) {
    if (this.justAddedTimer) clearTimeout(this.justAddedTimer);
    try {
      var _this$product, _this$product2;
      // Só passa cycle se o produto suporta dual-billing — caso contrário
      // o backend usa billing_cycle do produto como default.
      const cycle = (_this$product = this.product) != null && _this$product.has_dual_billing ? this.selectedCycle : undefined;
      const licenseType = (_this$product2 = this.product) != null && _this$product2.has_extended_license && this.selectedLicense === 'extended' ? 'extended' : undefined;
      await _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_10__.cartStore.add(productId, this.qty, cycle, licenseType);
      // Cart-icon bump no header — sinaliza "o item chegou aqui".
      // O feedback no botão em si é tratado pelo justAddedToCart abaixo.
      _common_utils_cartAddFeedback__WEBPACK_IMPORTED_MODULE_11__.cartAddFeedback.success(null);
      this.justAddedToCart = true;
      m.redraw();
      // 700ms: tempo suficiente pro cliente perceber a confirmação visual
      // antes do botão voltar ao estado normal. Aplica-se a todos os tipos
      // (one-time, assinaturas, serviços) — feedback consistente.
      this.justAddedTimer = setTimeout(() => {
        this.justAddedToCart = false;
        this.justAddedTimer = null;
        m.redraw();
      }, 700);
    } catch (e) {
      var _e$response$error2, _e$response2, _code$startsWith;
      const code = (_e$response$error2 = e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) != null ? _e$response$error2 : '';
      // Backend rejeita compra duplicada com error="already_owned" (ou
      // "bundle_already_owns:Nome" pra bundles). Recarregamos o produto
      // pra atualizar `already_subscribed` / `already_owned` e o botão
      // já alterna pro estado correto sozinho.
      if (code === 'already_owned' || (_code$startsWith = code.startsWith) != null && _code$startsWith.call(code, 'bundle_already_owns')) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'warning'
        }, this.t('product.already_owned_alert') || 'Você já possui este produto.');
        this.load();
        return;
      }
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('shop.add_error') || 'Erro ao adicionar');
    }
  }

  /** Ciclo efetivo: dual-billing usa selectedCycle, senão cai no billing_cycle. */
  effectiveCycle(p) {
    if (p.has_dual_billing) return this.selectedCycle;
    return p.billing_cycle || 'one_time';
  }

  /** Preço a exibir conforme o ciclo efetivo + tier de licença. */
  activePriceFor(p) {
    if (p.has_extended_license && this.selectedLicense === 'extended') {
      return Number(p.extended_price || p.price);
    }
    if (p.has_dual_billing && this.selectedCycle === 'yearly') {
      return Number(p.price_yearly || p.price);
    }
    if (p.on_sale && p.sale_price != null) {
      return Number(p.sale_price);
    }
    return Number(p.price);
  }

  /** Preço "de" (riscado) quando há promoção ativa no tier regular. */
  strikePriceFor(p) {
    if (p.on_sale && p.sale_price != null && this.selectedLicense !== 'extended' && !(p.has_dual_billing && this.selectedCycle === 'yearly')) {
      return Number(p.price);
    }
    return null;
  }
  async load() {
    this.loading = true;
    m.redraw();
    const vendor = m.route.param('vendor');
    const name = m.route.param('name');
    const slug = m.route.param('slug');
    const id = m.route.param('id');
    let endpoint;
    if (vendor && name) endpoint = "/marketplace/products/".concat(vendor, "/").concat(name);else if (slug) endpoint = "/marketplace/items/".concat(slug);else endpoint = "/marketplace/products/".concat(id);
    try {
      var _this$product$type, _this$product3, _this$product4, _this$product5, _this$product6;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', endpoint);
      this.product = r.data;
      (flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().mpProductType) = (_this$product$type = (_this$product3 = this.product) == null ? void 0 : _this$product3.type) != null ? _this$product$type : null;

      // Default do seletor de ciclo: o billing_cycle padrão do produto
      // (se o admin marcou "yearly", começa em yearly; senão monthly).
      if ((_this$product4 = this.product) != null && _this$product4.has_dual_billing) {
        this.selectedCycle = this.product.billing_cycle === 'yearly' ? 'yearly' : 'monthly';
      }

      // Atualiza título com nome do produto (SEO + UX da aba do navegador).
      if ((_this$product5 = this.product) != null && _this$product5.name) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().setTitle(this.product.name);
      }

      // Sempre normaliza para URL canônica (pretty URL) quando chegou
      // via /product/:id ou quando a identificação pode ser melhorada.
      const canonical = this.canonicalUrl(this.product);
      const current = m.route.get();
      if (canonical && current && !current.startsWith(canonical)) {
        m.route.set(canonical, null, {
          replace: true
        });
        return;
      }
      if ((_this$product6 = this.product) != null && _this$product6.id) {
        var _rv$data, _rv$meta;
        const rv = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', "/marketplace/products/".concat(this.product.id, "/reviews"));
        this.reviews = (_rv$data = rv.data) != null ? _rv$data : [];
        this.reviewMeta = (_rv$meta = rv.meta) != null ? _rv$meta : this.reviewMeta;
      }
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('product.load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  // URL canônica: /extension/{vendor}/{name} se tem package_name,
  // /item/{slug} se tem slug, senão /product/{id} como último recurso.
  canonicalUrl(p) {
    if (!p) return null;
    if (p.package_name && p.package_name.includes('/')) {
      const _p$package_name$split = p.package_name.split('/'),
        _p$package_name$split2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_p$package_name$split, 2),
        v = _p$package_name$split2[0],
        n = _p$package_name$split2[1];
      return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.extension', {
        vendor: v,
        name: n
      });
    }
    if (p.slug) {
      return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.item', {
        slug: p.slug
      });
    }
    return null;
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  // Cor derivada do nome do produto
  colorFor(name) {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = h * 31 + name.charCodeAt(i) >>> 0;
    return palette[h % palette.length];
  }
  iconFor(p) {
    var _p$category$slug, _p$category;
    if (p.package_name) return 'fab fa-php';
    const slug = (_p$category$slug = (_p$category = p.category) == null ? void 0 : _p$category.slug) != null ? _p$category$slug : '';
    if (slug.includes('theme')) return 'fas fa-palette';
    if (slug.includes('language')) return 'fas fa-language';
    if (p.type === 'digital') return 'fas fa-cloud-download-alt';
    return 'fas fa-box';
  }
  formatDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo'
    });
  }
  billingLabel(p) {
    if (p.is_open_source) return this.t('shop.open_source');
    // Em produtos com dual-billing o label segue o ciclo escolhido pelo
    // cliente — caso contrário mantém o billing_cycle do produto.
    const cycle = p.has_dual_billing ? this.selectedCycle : p.billing_cycle;
    if (cycle === 'monthly') return this.t('shop.billing_monthly');
    if (cycle === 'yearly') return this.t('shop.billing_yearly');
    return this.t('shop.billing_one_time');
  }
  view() {
    var _p$pool_available, _p$pool_available2;
    if (this.loading) {
      return m("div", {
        className: "MpProduct"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_6__["default"], {
        variant: "detail"
      }));
    }
    if (!this.product) {
      return m("div", {
        className: "MpProduct"
      }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("div", {
        className: "MpProduct-notFound"
      }, m("i", {
        className: "fas fa-exclamation-circle"
      }), m("p", null, this.t('product.not_found') || 'Produto não encontrado')));
    }
    const p = this.product;
    if (p.type === 'course') return this.renderCourseView(p);
    const color = this.colorFor(p.name);
    const isFree = !!p.is_open_source;
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    const isPool = !!p.unique_per_buyer;
    const poolAvail = Number((_p$pool_available = p.pool_available) != null ? _p$pool_available : 0);
    const outOfStock = p.type === 'physical' && p.stock <= 0 || isPool && poolAvail <= 0;
    const isComposer = !!p.package_name;
    return m("div", {
      className: "MpProduct"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.shop'),
      config: m.route.link,
      className: "MpProduct-back"
    }, m("i", {
      className: "fas fa-chevron-left"
    }), " ", this.t('product.back_to_store') || 'Voltar à loja'), m("section", {
      className: "MpProduct-hero"
    }, m("div", {
      className: "MpProduct-heroLeft"
    }, m("div", {
      className: 'MpProduct-heroIcon' + (p.is_book ? ' MpProduct-heroIcon--book' : ''),
      style: {
        '--mp-icon-bg': color + '1f',
        '--mp-icon-fg': color
      }
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: p.name
    }) : m("i", {
      className: this.iconFor(p)
    })), m("div", {
      className: "MpProduct-heroMeta"
    }, m("h1", {
      className: "MpProduct-title"
    }, p.name), p.seller && p.seller.username && m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.user_seller', {
        username: p.seller.username
      }),
      config: m.route.link,
      className: "MpProduct-seller",
      title: this.t('product.by_seller', {
        name: p.seller.store_name
      })
    }, m("i", {
      className: "fas fa-store"
    }), " ", p.seller.store_name, p.seller.rating > 0 && m("span", {
      className: "MpProduct-seller-rating"
    }, m("i", {
      className: "fas fa-star"
    }), " ", Number(p.seller.rating).toFixed(1), " (", p.seller.rating_count, ")")), m("div", {
      className: "MpProduct-heroRow"
    }, p.category && m("span", {
      className: "MpProduct-author"
    }, m("i", {
      className: "fas fa-tag"
    }), " ", p.category.name), p.category && m("div", {
      className: "MpProduct-dot"
    }), m("div", {
      className: "MpProduct-heroBadges"
    }, isFree && m("span", {
      className: "MpChip MpChip--sub"
    }, m("i", {
      className: "fas fa-code"
    }), " ", this.t('shop.open_source') || 'Open source'), isRecurring && m("span", {
      className: "MpChip MpChip--sub"
    }, m("i", {
      className: "fas fa-sync-alt"
    }), this.effectiveCycle(p) === 'yearly' ? this.t('shop.billing_yearly') : this.t('shop.billing_monthly')), isComposer && m("span", {
      className: "MpChip MpChip--ot"
    }, m("i", {
      className: "fab fa-php"
    }), " Composer"), p.visibility === 'private' && m("span", {
      className: "MpChip MpChip--private",
      "data-tooltip": this.t('shop.private_hint') || 'Acesso restrito por convite'
    }, m("i", {
      className: "fas fa-lock"
    }), this.t('shop.private_label') || 'Privada'), p.unique_per_buyer && m("span", {
      className: "MpChip MpChip--pool",
      "data-tooltip": this.t('shop.pool_hint') || 'Cada compra entrega 1 arquivo único do pool'
    }, m("i", {
      className: "fas fa-ticket-alt"
    }), ((_p$pool_available2 = p.pool_available) != null ? _p$pool_available2 : 0) > 0 ? this.t('shop.pool_left', {
      count: p.pool_available
    }) || "".concat(p.pool_available, " restantes") : this.t('shop.pool_sold_out') || 'Esgotado'), p.rating > 0 && m("span", {
      className: "MpProduct-rating"
    }, this.renderStars(p.rating), m("strong", null, Number(p.rating).toFixed(1)), p.reviews_count ? m("small", null, "(", p.reviews_count, ")") : null))))), m("div", {
      className: "MpProduct-heroRight"
    }, m("div", {
      className: "MpProduct-priceBlock"
    }, isFree ? m("div", {
      className: "MpProduct-priceFree"
    }, this.t('shop.free') || 'Grátis') : m('[', null, m("div", {
      className: "MpProduct-priceAmount"
    }, this.strikePriceFor(p) != null && m("s", {
      className: "MpProduct-priceWas"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(this.strikePriceFor(p))), (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(this.activePriceFor(p)), isRecurring && m("small", null, "/", this.effectiveCycle(p) === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short'))), m("div", {
      className: "MpProduct-priceLabel"
    }, this.billingLabel(p)))), p.has_extended_license && m("div", {
      className: "MpProduct-cycleSwitch MpProduct-licenseSwitch",
      role: "radiogroup",
      "aria-label": this.t('shop.choose_license') || 'Escolha a licença'
    }, m("button", {
      type: "button",
      role: "radio",
      "aria-checked": this.selectedLicense === 'regular',
      className: this.selectedLicense === 'regular' ? 'is-active' : '',
      onclick: () => {
        this.selectedLicense = 'regular';
        m.redraw();
      }
    }, this.t('shop.license_regular') || 'Regular', m("small", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(p.price))), m("button", {
      type: "button",
      role: "radio",
      "aria-checked": this.selectedLicense === 'extended',
      className: this.selectedLicense === 'extended' ? 'is-active' : '',
      onclick: () => {
        this.selectedLicense = 'extended';
        m.redraw();
      }
    }, this.t('shop.license_extended') || 'Estendida', m("small", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(p.extended_price)))), p.has_dual_billing && !p.already_subscribed && m("div", {
      className: "MpProduct-cycleSwitch",
      role: "radiogroup",
      "aria-label": this.t('shop.choose_billing') || 'Escolha o ciclo'
    }, m("button", {
      type: "button",
      role: "radio",
      "aria-checked": this.selectedCycle === 'monthly',
      className: this.selectedCycle === 'monthly' ? 'is-active' : '',
      onclick: () => {
        this.selectedCycle = 'monthly';
        m.redraw();
      }
    }, this.t('shop.cycle_monthly') || 'Mensal', m("small", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(p.price), "/", this.t('shop.per_month_short') || 'mês')), m("button", {
      type: "button",
      role: "radio",
      "aria-checked": this.selectedCycle === 'yearly',
      className: this.selectedCycle === 'yearly' ? 'is-active' : '',
      onclick: () => {
        this.selectedCycle = 'yearly';
        m.redraw();
      }
    }, this.t('shop.cycle_yearly') || 'Anual', m("small", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(p.price_yearly), "/", this.t('shop.per_year_short') || 'ano'))), (p.type === 'physical' || isPool) && !outOfStock && (() => {
      const cap = isPool ? poolAvail : p.stock;
      return m("div", {
        className: "MpProduct-qty"
      }, m("button", {
        type: "button",
        disabled: this.qty <= 1,
        onclick: () => {
          this.qty = Math.max(1, this.qty - 1);
          m.redraw();
        }
      }, m("i", {
        className: "fas fa-minus"
      })), m("input", {
        type: "number",
        min: "1",
        max: cap,
        value: this.qty,
        oninput: e => {
          const v = Number(e.target.value) || 1;
          this.qty = Math.max(1, Math.min(cap, v));
          m.redraw();
        }
      }), m("button", {
        type: "button",
        disabled: this.qty >= cap,
        onclick: () => {
          this.qty = Math.min(cap, this.qty + 1);
          m.redraw();
        }
      }, m("i", {
        className: "fas fa-plus"
      })));
    })(), this.renderBuyButton(p, isRecurring, outOfStock), m(_WishlistButton__WEBPACK_IMPORTED_MODULE_12__["default"], {
      productId: p.id,
      className: "MpProduct-wishlistBtn"
    }), (flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user && m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small MpProduct-reportBtn",
      title: this.t('report.button') || 'Denunciar',
      onclick: () => this.reportProduct(p.id)
    }, m("i", {
      className: "fas fa-flag"
    }), " ", this.t('report.button')))), isComposer && m("div", {
      className: "MpProduct-composerHint"
    }, m("div", {
      className: "MpProduct-composerHint-text"
    }, m("i", {
      className: "fab fa-php"
    }), m("div", null, m("strong", null, this.t('product.composer_only') || 'Pacote Composer'), m("small", null, this.t('product.composer_hint') || 'Entregue via composer require - sem download ZIP direto.'))), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--small",
      onclick: () => this.copy("composer require ".concat(p.package_name))
    }, m("code", null, "composer require ", p.package_name), m("i", {
      className: "fas fa-copy"
    }))), m("div", {
      className: "MpProduct-cols"
    }, m("main", {
      className: "MpProduct-main"
    }, this.renderTabs(), this.tab === 'overview' && this.renderOverview(p), this.tab === 'readme' && this.renderReadme(p), this.tab === 'changelog' && this.renderChangelog(p), this.tab === 'reviews' && this.renderReviews()), m("aside", {
      className: "MpProduct-sidebar"
    }, this.renderInfoCard(p), this.renderRequirementsCard(p))));
  }
  renderBuyButton(p, isRecurring, outOfStock) {
    var _p$course;
    // Curso já adquirido → vai direto pro player, não pro detalhe do pedido.
    if (p.type === 'course' && p.already_owned && (_p$course = p.course) != null && _p$course.id) {
      return m("a", {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.course', {
          id: p.course.id
        }),
        config: m.route.link,
        className: "MpBtn MpBtn--primary MpProduct-buyBtn"
      }, m("i", {
        className: "fas fa-play"
      }), " ", this.t('product.go_to_course') || 'Ir para o curso');
    }

    // Usuário já tem esse produto (assinatura ativa ou one-time já comprado)?
    // O backend devolve o ID exato do pedido/assinatura — linkamos direto
    // pro detalhe pra o cliente acessar a license_key/download/cancelar
    // num clique (em vez de ter que procurar na lista).
    if (p.already_subscribed) {
      // Sub vigente mas com cancelamento agendado — mostra aviso e
      // botão de reativar. POST /my/subscriptions/{id}/reactivate
      // remove o cancel_at_period_end na Stripe e aqui no banco.
      if (p.subscription_cancelling && p.existing_subscription_id) {
        // Formata a data do fim do período em PT-BR — "25 de mai. de 2026"
        // pra ficar curto e claro. Se vier null, fallback pra mensagem genérica.
        const endsAt = p.subscription_period_end ? new Date(p.subscription_period_end).toLocaleDateString(undefined, {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }) : null;
        const msg = endsAt ? this.t('product.subscription_cancelling_until', {
          date: endsAt
        }) || "Assinatura cancelada. Acesso at\xE9 ".concat(endsAt, ".") : this.t('product.subscription_cancelling') || 'Assinatura cancelada - acesso até o fim do ciclo.';
        return m("div", {
          className: "MpProduct-cancelling"
        }, m("button", {
          type: "button",
          className: "MpBtn MpBtn--primary MpBtn--small MpProduct-cancelling-btn",
          disabled: this.reactivating,
          onclick: () => this.reactivateSubscription(p)
        }, m("i", {
          className: this.reactivating ? 'fas fa-circle-notch fa-spin' : 'fas fa-redo'
        }), ' ', this.t('product.reactivate_subscription') || 'Reativar assinatura'), m("small", {
          className: "MpProduct-cancelling-msg"
        }, msg));
      }

      // Texto diferenciado: assinatura recorrente VS serviço (sem cobrança
      // dual via Stripe Subs). Tooltip mantém a frase completa.
      const subLabel = p.type === 'service' ? this.t('product.service_active') || 'Serviço ativo' : this.t('product.subscription_active') || 'Assinatura ativa';
      const href = p.existing_subscription_id ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.subscriptions') + '#sub-' + p.existing_subscription_id : flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.subscriptions');
      return m("a", {
        href: href,
        config: m.route.link,
        className: "MpBtn MpProduct-buyBtn MpProduct-ownedBtn",
        title: subLabel
      }, m("i", {
        className: "fas fa-check-circle"
      }), subLabel);
    }
    // "Já possui" só faz sentido para produtos NÃO-físicos: digital/service
    // são entregues uma vez e ponto. Físico é re-comprável (pode pedir
    // unidades adicionais), então sempre mostra o botão normal de compra.
    // Pool unique_per_buyer também é re-comprável por design — cada
    // compra entrega um arquivo NOVO do pool, então mostramos sempre o
    // botão padrão "Adicionar" mesmo se o user já tem ingresso(s).
    if (p.already_owned && p.type !== 'physical' && !p.unique_per_buyer) {
      // Service one-time (sem subscription) também mostra "Serviço ativo"
      // — é um acesso único concedido e o cliente já tem.
      const ownedLabel = p.type === 'service' ? this.t('product.service_active') || 'Serviço ativo' : this.t('product.already_owned') || 'Já possui';
      const href = p.existing_order_id ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.order.detail', {
        id: p.existing_order_id
      }) : flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.orders');
      return m("a", {
        href: href,
        config: m.route.link,
        className: "MpBtn MpProduct-buyBtn MpProduct-ownedBtn",
        title: ownedLabel
      }, m("i", {
        className: "fas fa-check-circle"
      }), ownedLabel);
    }
    const added = this.justAddedToCart;
    return m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7___default()), {
      className: 'MpBtn MpProduct-buyBtn ' + (added ? 'MpBtn--success MpProduct-buyBtn--added' : 'MpBtn--primary'),
      icon: added ? 'fas fa-check' : isRecurring ? 'fas fa-sync-alt' : 'fas fa-cart-plus',
      disabled: outOfStock || added,
      onclick: () => this.addToCart(p.id)
    }, outOfStock ? this.t('shop.out_of_stock') : added ? this.t('shop.added_to_cart') || 'Adicionado ao carrinho' : isRecurring ? this.t('product.subscribe') || 'Assinar agora' : this.t('product.add_to_cart'));
  }
  renderTabs() {
    var _this$reviewMeta$tota, _this$reviewMeta;
    const tabs = [['overview', this.t('product.tab_overview') || 'Overview', true]];
    if (this.product.has_readme) {
      tabs.push(['readme', this.t('product.tab_readme') || 'README', true]);
    }
    if (this.product.changelog || this.product.versions_total) {
      tabs.push(['changelog', this.t('product.tab_changelog') || 'Changelog', true]);
    }
    tabs.push(['reviews', "".concat(this.t('product.tab_reviews') || 'Avaliações', " (").concat((_this$reviewMeta$tota = (_this$reviewMeta = this.reviewMeta) == null ? void 0 : _this$reviewMeta.total) != null ? _this$reviewMeta$tota : 0, ")"), true]);
    return m("nav", {
      className: "MpProduct-tabs"
    }, tabs.map(_ref => {
      let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 2),
        key = _ref2[0],
        label = _ref2[1];
      return m("button", {
        type: "button",
        key: key,
        className: "MpProduct-tab".concat(this.tab === key ? ' is-active' : ''),
        onclick: () => {
          this.tab = key;
          m.redraw();
        }
      }, label);
    }));
  }
  renderOverview(p) {
    return m("div", {
      className: "MpProduct-section"
    }, m("h2", null, this.t('product.tab_overview') || 'Overview'), p.description ? m("div", {
      className: "MpProduct-prose"
    }, p.description.split(/\n{2,}/).map((para, i) => m("p", {
      key: i
    }, para))) : m("p", {
      className: "MpProduct-prose helpText"
    }, this.t('product.no_description') || 'Sem descrição disponível.'), p.features && m("div", {
      className: "MpProduct-section"
    }, m("h2", null, this.t('product.features') || 'Recursos'), m("pre", {
      className: "MpProduct-features"
    }, p.features)), this.renderScreenshots(p), this.renderCourseContents(p));
  }
  renderCourseContents(p) {
    const course = p.course;
    if (!course || !Array.isArray(course.lessons) || course.lessons.length === 0) return null;
    const owned = !!p.already_owned;
    return m("div", {
      className: "MpProduct-section MpProduct-course"
    }, m("h2", null, m("i", {
      className: "fas fa-graduation-cap"
    }), " ", this.t('product.course_contents') || 'Conteúdo do curso'), course.overview && m("p", {
      className: "MpProduct-prose"
    }, course.overview), m("ul", {
      className: "MpProduct-courseLessons"
    }, course.lessons.map(l => m("li", {
      key: l.id,
      className: 'MpProduct-courseLesson' + (l.is_preview ? ' is-preview' : '')
    }, m("i", {
      className: 'fas fa-' + (l.is_preview || owned ? 'play-circle' : 'lock')
    }), m("span", null, l.title), l.is_preview && m("span", {
      className: "MpProduct-previewTag"
    }, this.t('product.preview') || 'Prévia')))), owned && m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.course', {
        id: course.id
      }),
      config: m.route.link,
      className: "MpBtn MpBtn--primary"
    }, m("i", {
      className: "fas fa-play"
    }), " ", this.t('product.go_to_course') || 'Ir para o curso'));
  }
  renderScreenshots(p) {
    const shots = Array.isArray(p.screenshots) ? p.screenshots : [];
    // Pool unique_per_buyer (ingressos, códigos): screenshots não fazem
    // sentido — o "produto" é um arquivo único entregue após a compra.
    // Só mostra a seção se houver screenshots de fato uploadadas.
    if (p.unique_per_buyer && shots.length === 0) return null;
    const MAX_THUMBS = 6;
    const visible = shots.slice(0, MAX_THUMBS);
    const hidden = Math.max(0, shots.length - MAX_THUMBS);
    return m("div", {
      className: "MpProduct-section"
    }, m("h2", null, this.t('product.screenshots') || 'Screenshots'), shots.length === 0 ? m("div", {
      className: "MpProduct-screensEmpty"
    }, m("i", {
      className: "fas fa-image"
    }), m("span", null, this.t('product.no_screenshots') || 'Sem screenshots')) : m("div", {
      className: "MpProduct-gallery"
    }, visible.map((s, i) => {
      const isLast = i === visible.length - 1 && hidden > 0;
      return m("button", {
        type: "button",
        key: s,
        className: "MpProduct-gallery-item",
        onclick: e => {
          e.preventDefault();
          this.openLightbox(i);
        }
      }, m("img", {
        src: "/assets/marketplace/".concat(s),
        alt: "",
        loading: "lazy"
      }), isLast && m("span", {
        className: "MpProduct-gallery-more"
      }, "+", hidden));
    })), this.lightboxIndex !== null && this.renderLightbox(shots));
  }
  openLightbox(index) {
    this.lightboxIndex = index;
    document.body.style.overflow = 'hidden';
    m.redraw();
  }
  closeLightbox() {
    this.lightboxIndex = null;
    document.body.style.overflow = '';
    m.redraw();
  }
  moveLightbox(delta, total) {
    if (this.lightboxIndex === null) return;
    this.lightboxIndex = (this.lightboxIndex + delta + total) % total;
    m.redraw();
  }
  renderLightbox(shots) {
    const idx = this.lightboxIndex;
    const src = "/assets/marketplace/".concat(shots[idx]);
    return m("div", {
      className: "MpLightbox",
      onclick: () => this.closeLightbox(),
      onkeydown: e => {
        if (e.key === 'Escape') this.closeLightbox();
        if (e.key === 'ArrowRight') this.moveLightbox(1, shots.length);
        if (e.key === 'ArrowLeft') this.moveLightbox(-1, shots.length);
      },
      tabindex: "0",
      oncreate: vnode => vnode.dom.focus()
    }, m("button", {
      type: "button",
      className: "MpLightbox-close",
      onclick: e => {
        e.stopPropagation();
        this.closeLightbox();
      },
      title: this.t('product.close')
    }, m("i", {
      className: "fas fa-times"
    })), shots.length > 1 && m("button", {
      type: "button",
      className: "MpLightbox-nav MpLightbox-nav--prev",
      onclick: e => {
        e.stopPropagation();
        this.moveLightbox(-1, shots.length);
      }
    }, m("i", {
      className: "fas fa-chevron-left"
    })), m("img", {
      className: "MpLightbox-img",
      src: src,
      alt: "",
      onclick: e => e.stopPropagation()
    }), shots.length > 1 && m("button", {
      type: "button",
      className: "MpLightbox-nav MpLightbox-nav--next",
      onclick: e => {
        e.stopPropagation();
        this.moveLightbox(1, shots.length);
      }
    }, m("i", {
      className: "fas fa-chevron-right"
    })), m("div", {
      className: "MpLightbox-counter"
    }, idx + 1, " / ", shots.length));
  }
  embedUrl(url) {
    const yt = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
    if (yt) return 'https://www.youtube.com/embed/' + yt[1] + '?rel=0';
    const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vm) return 'https://player.vimeo.com/video/' + vm[1];
    return url;
  }
  formatDuration(seconds) {
    if (!seconds || seconds <= 0) return '';
    const h = Math.floor(seconds / 3600);
    const mnt = Math.round(seconds % 3600 / 60);
    if (h > 0) return h + 'h' + (mnt > 0 ? ' ' + mnt + 'm' : '');
    return mnt + 'm';
  }
  renderCourseView(p) {
    const course = p.course || {};
    const lessons = Array.isArray(course.lessons) ? course.lessons : [];
    const isFree = p.price <= 0;
    const owned = !!p.already_owned;
    const hasPreview = lessons.some(l => l.preview_video_url);
    if (this.coursePreviewUrl === undefined) {
      const firstPreview = lessons.find(l => l.preview_video_url);
      this.coursePreviewUrl = firstPreview ? firstPreview.preview_video_url : course.intro_video_url || null;
    }
    const duration = this.formatDuration(course.duration_seconds || 0);
    return m("div", {
      className: "MpProduct MpCoursePage"
    }, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_5__.MpNavHelper)(), m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().route('marketplace.courses_store'),
      config: m.route.link,
      className: "MpProduct-back"
    }, m("i", {
      className: "fas fa-chevron-left"
    }), " ", this.t('product.back_to_courses') || 'Voltar aos cursos'), m("div", {
      className: "MpCoursePage-grid"
    }, this.renderCoursePlayer(p, course), m("div", {
      className: "MpCoursePage-area MpCoursePage-area--head"
    }, m("h1", null, p.name), m("div", {
      className: "MpCoursePage-meta"
    }, p.rating > 0 && m("span", {
      className: "MpProduct-rating"
    }, this.renderStars(p.rating), m("strong", null, Number(p.rating).toFixed(1)), p.reviews_count ? m("small", null, "(", p.reviews_count, ")") : null), m("span", {
      className: "MpCoursePage-metaItem"
    }, m("i", {
      className: "fas fa-play-circle"
    }), " ", this.t('product.lessons_n', {
      count: course.lesson_count || lessons.length
    })), duration && m("span", {
      className: "MpCoursePage-metaItem"
    }, m("i", {
      className: "fas fa-clock"
    }), " ", duration))), m("aside", {
      className: "MpCoursePage-area MpCoursePage-area--buy"
    }, m("div", {
      className: "MpCoursePage-buyCard"
    }, m("div", {
      className: "MpCoursePage-buyTitle"
    }, this.t('product.full_course') || 'Curso completo'), m("div", {
      className: "MpCoursePage-buyPrice"
    }, isFree ? this.t('shop.free') || 'Grátis' : (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_9__.formatMoney)(this.activePriceFor(p))), m("div", {
      className: "MpCoursePage-buyAction"
    }, this.renderBuyButton(p, false, false)), m("ul", {
      className: "MpCoursePage-includes"
    }, m("li", null, m("i", {
      className: "fas fa-play-circle"
    }), " ", this.t('product.lessons_n', {
      count: course.lesson_count || lessons.length
    })), duration && m("li", null, m("i", {
      className: "fas fa-clock"
    }), " ", this.t('product.includes_duration', {
      duration
    }) || duration), hasPreview && m("li", null, m("i", {
      className: "fas fa-eye"
    }), " ", this.t('product.includes_preview') || 'Prévia disponível'), m("li", null, m("i", {
      className: "fas fa-infinity"
    }), " ", this.t('product.includes_lifetime') || 'Acesso vitalício')), m("p", {
      className: "MpCoursePage-guarantee"
    }, m("i", {
      className: "fas fa-shield-alt"
    }), " ", this.t('product.money_back') || 'Garantia de reembolso de 7 dias'))), m("section", {
      className: "MpProduct-section MpCoursePage-area MpCoursePage-area--about"
    }, m("h2", null, this.t('product.tab_overview') || 'Sobre o curso'), course.overview_html ? m("div", {
      className: "MpProduct-prose MarketplaceReadme"
    }, m.trust(course.overview_html)) : p.description ? m("div", {
      className: "MpProduct-prose"
    }, p.description.split(/\n{2,}/).map((para, i) => m("p", {
      key: i
    }, para))) : m("p", {
      className: "MpProduct-prose helpText"
    }, this.t('product.no_description') || 'Sem descrição.')), m("section", {
      className: "MpProduct-section MpCoursePage-area MpCoursePage-area--curric"
    }, m("h2", null, this.t('product.course_curriculum') || 'Conteúdo do curso'), m("p", {
      className: "helpText"
    }, this.t('product.course_curriculum_hint', {
      count: course.lesson_count || lessons.length
    })), m("ol", {
      className: "MpCoursePage-curriculum"
    }, lessons.map((l, i) => {
      const playable = !!l.preview_video_url;
      return m("li", {
        key: l.id,
        className: 'MpCoursePage-lesson' + (playable ? ' is-playable' : ''),
        onclick: playable ? () => {
          this.coursePreviewUrl = l.preview_video_url;
          this.coursePlaying = true;
          window.scrollTo({
            top: 0,
            behavior: 'smooth'
          });
        } : undefined
      }, m("span", {
        className: "MpCoursePage-lessonNum"
      }, i + 1), m("span", {
        className: "MpCoursePage-lessonTitle"
      }, l.title), l.duration_seconds > 0 && m("span", {
        className: "MpCoursePage-lessonDur"
      }, this.formatDuration(l.duration_seconds)), l.is_preview ? m("span", {
        className: "MpChip MpChip--sub"
      }, this.t('product.preview') || 'Prévia') : m("i", {
        className: 'fas ' + (owned ? 'fa-play-circle' : 'fa-lock') + ' MpCoursePage-lessonIcon'
      }));
    }))), m("div", {
      className: "MpCoursePage-area MpCoursePage-area--reviews"
    }, this.renderReviews())));
  }
  renderCoursePlayer(p, course) {
    const cover = p.image ? "/assets/marketplace/".concat(p.image) : course.image || null;
    const hasVideo = !!this.coursePreviewUrl;
    return m("div", {
      className: "MpCoursePage-area MpCoursePage-area--player"
    }, m("div", {
      className: "MpCoursePage-player"
    }, this.coursePlaying && hasVideo ? m("iframe", {
      src: this.embedUrl(this.coursePreviewUrl),
      allow: "autoplay; fullscreen; picture-in-picture",
      allowfullscreen: true,
      frameborder: "0"
    }) : cover ? m("div", {
      className: "MpCoursePage-cover"
    }, m("img", {
      src: cover,
      alt: p.name
    }), hasVideo && m("button", {
      type: "button",
      className: "MpCoursePage-coverPlay",
      onclick: () => this.coursePlaying = true,
      "aria-label": this.t('product.play')
    }, m("i", {
      className: "fas fa-play"
    }))) : hasVideo ? m("iframe", {
      src: this.embedUrl(this.coursePreviewUrl),
      allow: "autoplay; fullscreen; picture-in-picture",
      allowfullscreen: true,
      frameborder: "0"
    }) : m("div", {
      className: "MpCoursePage-playerEmpty"
    }, m("i", {
      className: "fas fa-graduation-cap"
    }))));
  }
  loadChangelogVersions(offset) {
    this.clLoading = true;
    this.clLoaded = true;
    m.redraw();
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', "/marketplace/products/".concat(this.product.id, "/versions-public?offset=").concat(offset, "&limit=").concat(this.clLimit)).then(r => {
      var _r$data, _r$total, _r$offset;
      this.clVersions = (_r$data = r == null ? void 0 : r.data) != null ? _r$data : [];
      this.clTotal = (_r$total = r == null ? void 0 : r.total) != null ? _r$total : 0;
      this.clOffset = (_r$offset = r == null ? void 0 : r.offset) != null ? _r$offset : offset;
    }).catch(() => {
      this.clVersions = [];
    }).finally(() => {
      this.clLoading = false;
      m.redraw();
    });
  }
  renderChangelog(p) {
    var _p$versions_total;
    const hasHistory = ((_p$versions_total = p.versions_total) != null ? _p$versions_total : 0) > 0;
    if (hasHistory) {
      if (!this.clLoaded) this.loadChangelogVersions(0);
      const page = Math.floor(this.clOffset / this.clLimit) + 1;
      const pages = Math.max(1, Math.ceil((this.clTotal || 0) / this.clLimit));
      return m("div", {
        className: "MpProduct-section"
      }, m("h2", null, this.t('product.tab_changelog') || 'Changelog'), this.clLoading ? m("p", {
        className: "MpProduct-prose helpText"
      }, this.t('product.loading') || 'Carregando...') : m('[', null, m("ol", {
        className: "MpProduct-releases"
      }, this.clVersions.map(v => m("li", {
        key: v.version,
        className: "MpProduct-release"
      }, m("div", {
        className: "MpProduct-releaseHead"
      }, m("code", {
        className: "MpProduct-releaseVer"
      }, v.version), v.source === 'github' && m("span", {
        className: "MpChip MpChip--ot"
      }, m("i", {
        className: "fab fa-github"
      })), v.released_at && m("span", {
        className: "MpProduct-releaseDate"
      }, this.formatReleaseDate(v.released_at))), v.changelog_html ? m("div", {
        className: "MpProduct-prose MarketplaceReadme"
      }, m.trust(v.changelog_html)) : m("p", {
        className: "MpProduct-prose helpText"
      }, this.t('product.no_changelog') || 'Sem notas.')))), pages > 1 && m("div", {
        className: "MpProduct-releasePager"
      }, m("button", {
        type: "button",
        className: "MpBtn MpBtn--outline MpBtn--small",
        disabled: this.clOffset <= 0 || this.clLoading,
        onclick: () => this.loadChangelogVersions(Math.max(0, this.clOffset - this.clLimit))
      }, m("i", {
        className: "fas fa-chevron-left"
      }), " ", this.t('product.prev') || 'Anterior'), m("span", {
        className: "MpProduct-releasePage"
      }, page, " / ", pages), m("button", {
        type: "button",
        className: "MpBtn MpBtn--outline MpBtn--small",
        disabled: this.clOffset + this.clLimit >= this.clTotal || this.clLoading,
        onclick: () => this.loadChangelogVersions(this.clOffset + this.clLimit)
      }, this.t('product.next') || 'Próxima', " ", m("i", {
        className: "fas fa-chevron-right"
      })))));
    }
    return m("div", {
      className: "MpProduct-section"
    }, m("h2", null, this.t('product.tab_changelog') || 'Changelog'), p.changelog_html ? m("div", {
      className: "MpProduct-prose MarketplaceReadme"
    }, m.trust(p.changelog_html)) : p.changelog ? m("pre", {
      className: "MpProduct-features"
    }, p.changelog) : m("p", {
      className: "MpProduct-prose helpText"
    }, this.t('product.no_changelog') || 'Sem histórico.'));
  }
  formatReleaseDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }
  renderReadme(p) {
    if (!this.readmeLoaded && !this.readmeLoading) {
      this.readmeLoading = true;
      (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('GET', "/marketplace/products/".concat(p.id, "/readme")).then(r => {
        var _r$data$html, _r$data2;
        this.readmeHtml = (_r$data$html = r == null || (_r$data2 = r.data) == null ? void 0 : _r$data2.html) != null ? _r$data$html : null;
      }).catch(() => {
        this.readmeHtml = null;
      }).finally(() => {
        this.readmeLoading = false;
        this.readmeLoaded = true;
        m.redraw();
      });
    }
    return m("div", {
      className: "MpProduct-section"
    }, m("h2", null, this.t('product.tab_readme') || 'README'), this.readmeLoading ? m("p", {
      className: "MpProduct-prose helpText"
    }, this.t('product.loading') || 'Carregando...') : this.readmeHtml ? m("div", {
      className: "MarketplaceReadme"
    }, m.trust(this.readmeHtml)) : m("p", {
      className: "MpProduct-prose helpText"
    }, this.t('product.readme_empty') || 'Sem README.'));
  }
  renderReviews() {
    return m("div", {
      className: "MpProduct-section"
    }, m("h2", null, this.t('product.reviews_title') || 'Avaliações', m("small", null, " (", this.reviewMeta.total, ")")), (flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().session).user && this.renderReviewForm(), this.reviews.length === 0 ? m("p", {
      className: "MpProduct-prose helpText"
    }, this.t('product.no_reviews') || 'Ainda sem avaliações.') : m("ul", {
      className: "MpProduct-reviews"
    }, this.reviews.map(r => m("li", {
      key: r.id,
      className: "MpProduct-review"
    }, m("div", {
      className: "MpProduct-reviewAvatar"
    }, r.avatar_url ? m("img", {
      src: r.avatar_url,
      alt: "",
      loading: "lazy"
    }) : r.user_name.charAt(0).toUpperCase()), m("div", {
      className: "MpProduct-reviewBody"
    }, m("div", {
      className: "MpProduct-reviewHead"
    }, m("strong", null, r.user_name), this.renderStars(r.rating), m("span", null, this.formatDate(r.created_at))), r.comment && m("p", null, r.comment))))));
  }
  renderInfoCard(p) {
    const items = [];
    if (p.package_name) {
      items.push({
        icon: 'fab fa-php',
        label: 'Package',
        value: m("code", null, p.package_name)
      });
    }
    if (p.version) {
      items.push({
        icon: 'fas fa-code-branch',
        label: this.t('product.version'),
        value: m("strong", null, p.version)
      });
    }
    if (p.version_updated_at) {
      items.push({
        icon: 'fas fa-calendar-alt',
        label: this.t('product.version_updated_at'),
        value: this.formatDate(p.version_updated_at)
      });
    }
    items.push({
      icon: 'fas fa-receipt',
      label: this.t('discover.billing') || 'Cobrança',
      value: this.billingLabel(p)
    });
    if (p.reviews_count > 0 || p.rating > 0) {
      items.push({
        icon: 'fas fa-star',
        label: this.t('product.rating') || 'Avaliação',
        value: m("span", {
          className: "MpProduct-infoRating"
        }, m("strong", null, Number(p.rating).toFixed(1)), " (", p.reviews_count, ")")
      });
    }
    if (p.type === 'physical') {
      items.push({
        icon: 'fas fa-boxes',
        label: this.t('product.stock') || 'Estoque',
        value: p.stock > 0 ? "".concat(p.stock, " ").concat(this.t('product.units') || 'unidades') : this.t('shop.out_of_stock')
      });
    }
    return m("div", {
      className: "MpProduct-card"
    }, m("h3", null, this.t('product.info') || 'Informações'), m("div", {
      className: "MpProduct-infoList"
    }, items.map((it, i) => m("div", {
      className: "MpProduct-infoRow",
      key: i
    }, m("div", {
      className: "MpProduct-infoIcon"
    }, m("i", {
      className: it.icon
    })), m("div", {
      className: "MpProduct-infoContent"
    }, m("span", {
      className: "MpProduct-infoLabel"
    }, it.label), m("span", {
      className: "MpProduct-infoValue"
    }, it.value))))));
  }
  renderRequirementsCard(p) {
    const reqs = [];
    if (p.requires_flarum) reqs.push("Flarum ".concat(p.requires_flarum));
    if (p.requires_php) reqs.push("PHP ".concat(p.requires_php));
    if (reqs.length === 0 && p.package_name) {
      reqs.push('Flarum 2.0+', 'PHP 8.1+');
    }
    if (reqs.length === 0) return null;
    return m("div", {
      className: "MpProduct-card"
    }, m("h3", null, this.t('product.requirements') || 'Requisitos'), m("ul", {
      className: "MpProduct-reqList"
    }, reqs.map((r, i) => m("li", {
      key: i
    }, m("i", {
      className: "fas fa-check-circle"
    }), m("span", null, r)))));
  }
  renderReviewForm() {
    return m("form", {
      className: "MpProduct-reviewForm",
      onsubmit: e => {
        e.preventDefault();
        this.submitReview();
      }
    }, m("h3", null, this.t('product.write_review')), m("label", null, this.t('product.your_rating')), m("div", {
      className: "MpProduct-reviewFormStars"
    }, [1, 2, 3, 4, 5].map(n => m("i", {
      key: n,
      className: "fas fa-star ".concat(this.myRating >= n ? 'active' : ''),
      onclick: () => {
        this.myRating = n;
        m.redraw();
      }
    }))), m("textarea", {
      rows: "3",
      placeholder: this.t('product.comment_placeholder'),
      value: this.myComment,
      oninput: e => {
        this.myComment = e.target.value;
        m.redraw();
      }
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_7___default()), {
      type: "submit",
      className: "MpBtn MpBtn--primary",
      loading: this.submittingReview
    }, this.t('product.submit_review')));
  }
  async submitReview() {
    if (this.submittingReview) return;
    this.submittingReview = true;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_8__.api)('POST', "/marketplace/products/".concat(this.product.id, "/reviews"), {
        rating: this.myRating,
        comment: this.myComment
      });
      this.myComment = '';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('product.review_saved'));
      await this.load();
    } catch (e) {
      var _e$response3;
      const err = e == null || (_e$response3 = e.response) == null ? void 0 : _e$response3.error;
      const key = err === 'purchase_required' ? 'purchase_required' : 'review_error';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('product.' + key));
    } finally {
      this.submittingReview = false;
      m.redraw();
    }
  }
  renderStars(rating) {
    return m("span", {
      className: "MpProduct-stars"
    }, [1, 2, 3, 4, 5].map(n => m("i", {
      key: n,
      className: "fas fa-star ".concat(rating >= n - 0.25 ? 'active' : '')
    })));
  }
  copy(text) {
    var _navigator$clipboard;
    (_navigator$clipboard = navigator.clipboard) == null || _navigator$clipboard.writeText(text);
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
      type: 'success'
    }, this.t('packages.copied') || 'Copiado');
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ProductPage', ProductPage);

/***/ },

/***/ "./src/forum/components/ProductRemovedNotification.tsx"
/*!*************************************************************!*\
  !*** ./src/forum/components/ProductRemovedNotification.tsx ***!
  \*************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductRemovedNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Alerta ao dono (vendedor) de que seu produto foi removido após uma denúncia.
 * O subject é o próprio destinatário (User); o nome do produto vem de content().
 * Leva a "Meus produtos", já que o produto foi desativado da loja.
 */
class ProductRemovedNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-ban';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.my_products');
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.product_removed', {
      product: data.product_name
    });
  }
  excerpt() {
    var _ref2, _data$product_name;
    const data = (_ref2 = this.attrs.notification.content()) != null ? _ref2 : {};
    return (_data$product_name = data.product_name) != null ? _data$product_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ProductRemovedNotification', ProductRemovedNotification);

/***/ },

/***/ "./src/forum/components/ProductVersionNotification.tsx"
/*!*************************************************************!*\
  !*** ./src/forum/components/ProductVersionNotification.tsx ***!
  \*************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductVersionNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "um item que você comprou ganhou uma versão nova". O
 * subject é o próprio destinatário (User); nome do produto e versão vêm de
 * content() (data). Leva para "Meus downloads" para baixar a versão nova.
 */
class ProductVersionNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-arrow-up-right-dots';
  }
  href() {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.downloads');
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.product_version', {
      product: data.product_name,
      version: data.version
    });
  }
  excerpt() {
    var _version, _this$attrs$notificat;
    return (_version = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.version) != null ? _version : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ProductVersionNotification', ProductVersionNotification);

/***/ },

/***/ "./src/forum/components/ReportProductModal.tsx"
/*!*****************************************************!*\
  !*** ./src/forum/components/ReportProductModal.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ReportProductModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");





const REASONS = ['ip_dmca', 'prohibited', 'misleading', 'malware', 'other'];
/**
 * Formulário de denúncia de produto: motivo (allowlist) + detalhes opcionais.
 * Envia para /marketplace/products/{id}/report. O backend bloqueia duplicata
 * pendente do mesmo denunciante.
 */
class ReportProductModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "reason", 'ip_dmca');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "details", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "submitting", false);
  }
  className() {
    return 'Modal--small ReportProductModal';
  }
  title() {
    return this.t('title');
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.report.' + k, vars);
  }
  content() {
    return m("div", {
      className: "Modal-body"
    }, m("div", {
      className: "Form"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('reason_label')), m("select", {
      className: "FormControl",
      "aria-label": this.t('reason_label'),
      value: this.reason,
      onchange: e => {
        this.reason = e.target.value;
      }
    }, REASONS.map(r => m("option", {
      key: r,
      value: r
    }, this.t('reason_' + r))))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('details_label')), m("textarea", {
      className: "FormControl",
      rows: "4",
      value: this.details,
      placeholder: this.t('details_placeholder'),
      oninput: e => {
        this.details = e.target.value;
      }
    })), m("div", {
      className: "Form-group"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      type: "button",
      className: "Button Button--primary Button--block",
      loading: this.submitting,
      onclick: e => this.onsubmit(e)
    }, this.t('submit')))));
  }
  onsubmit(e) {
    e.preventDefault();
    this.submitting = true;
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/products/".concat(this.attrs.productId, "/report"), {
      reason: this.reason,
      details: this.details
    }).then(() => {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('sent'));
      this.hide();
    }).catch(err => {
      var _err$response;
      this.submitting = false;
      const code = err == null || (_err$response = err.response) == null ? void 0 : _err$response.error;
      const msg = code === 'already_reported' ? this.t('error_already_reported') : this.t('error_generic');
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, msg);
      m.redraw();
    });
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ReportProductModal', ReportProductModal);

/***/ },

/***/ "./src/forum/components/ReviewsProfileSection.tsx"
/*!********************************************************!*\
  !*** ./src/forum/components/ReviewsProfileSection.tsx ***!
  \********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ReviewsProfileSection)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/helpers/humanTime */ "flarum/common/helpers/humanTime");
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");







/**
 * Aba "Reviews" do perfil: avaliacoes que o usuario ESCREVEU (de produto e de
 * vendedor), separada da pagina de vendedor (que mostra as recebidas). Lista
 * publica das aprovadas, com nota, alvo e data. No proprio perfil, o autor pode
 * editar ou excluir cada avaliacao que escreveu (recebidas nao sao editaveis).
 */
class ReviewsProfileSection extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "data", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "fetchedFor", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "editingId", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "editRating", 5);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "editBody", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.user_reviews.' + k, vars);
  }
  ensureLoaded(userId) {
    if (!userId || this.fetchedFor === userId) return;
    this.fetchedFor = userId;
    this.loading = true;
    this.data = null;
    this.editingId = null;
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/users/' + userId + '/reviews').then(r => {
      var _r$data;
      this.data = (_r$data = r.data) != null ? _r$data : [];
    }).catch(() => {
      this.data = [];
    }).then(() => {
      this.loading = false;
      m.redraw();
    });
  }

  /** O visitante e o dono do perfil (pode gerenciar as proprias avaliacoes)? */
  isOwner() {
    const user = this.attrs.user;
    const me = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user;
    return !!(me && user && typeof user.id === 'function' && Number(me.id()) === Number(user.id()));
  }

  /** Recebidas sao de outras pessoas: nao editaveis. So produto/vendedor escritas. */
  canManage(r) {
    return this.isOwner() && (r.type === 'product' || r.type === 'seller');
  }
  startEdit(r) {
    var _r$body;
    this.editingId = r.id;
    this.editRating = r.rating;
    this.editBody = (_r$body = r.body) != null ? _r$body : '';
  }
  cancelEdit() {
    this.editingId = null;
    this.saving = false;
  }
  async saveEdit(r) {
    this.saving = true;
    m.redraw();
    try {
      if (r.type === 'product' && r.target_id) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/products/".concat(r.target_id, "/reviews"), {
          rating: this.editRating,
          comment: this.editBody
        });
      } else if (r.type === 'seller' && r.seller_id) {
        var _r$product_id;
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/sellers/".concat(r.seller_id, "/reviews"), {
          rating: this.editRating,
          body: this.editBody,
          product_id: (_r$product_id = r.product_id) != null ? _r$product_id : null
        });
      } else {
        throw new Error('unsupported');
      }
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      this.editingId = null;
      this.reload();
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  async deleteReview(r) {
    if (!confirm(this.t('confirm_delete'))) return;
    const path = r.type === 'seller' ? "/marketplace/seller-reviews/".concat(r.review_id) : "/marketplace/reviews/".concat(r.review_id);
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', path);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('deleted'));
      if (this.editingId === r.id) this.editingId = null;
      this.reload();
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('delete_failed'));
    }
  }

  /** Recarrega a lista apos editar/excluir. */
  reload() {
    const user = this.attrs.user;
    if (!user || typeof user.id !== 'function') return;
    this.fetchedFor = 0;
    this.ensureLoaded(Number(user.id()));
  }
  stars(rating) {
    return m("span", {
      className: "MpUserReviews-stars"
    }, [1, 2, 3, 4, 5].map(n => m("i", {
      key: n,
      className: 'fas fa-star' + (n <= rating ? ' is-on' : '')
    })));
  }
  ratePicker() {
    return m("span", {
      className: "MpUserReviews-ratePick"
    }, [1, 2, 3, 4, 5].map(n => m("i", {
      key: n,
      className: 'fas fa-star' + (n <= this.editRating ? ' is-on' : ''),
      onclick: () => this.editRating = n
    })));
  }
  view() {
    var _this$data;
    const user = this.attrs.user;
    if (!user || typeof user.id !== 'function') return null;
    this.ensureLoaded(Number(user.id()));
    if (this.loading && !this.data) {
      return m("section", {
        className: "MpUserReviews"
      }, m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_6__["default"], {
        variant: "list"
      }));
    }
    const items = (_this$data = this.data) != null ? _this$data : [];
    return m("section", {
      className: "MpUserReviews"
    }, m("div", {
      className: "MpUserReviews-head"
    }, m("h4", {
      className: "MpUserReviews-title"
    }, this.t('title')), items.length > 0 && m("span", {
      className: "MpUserReviews-count"
    }, items.length)), items.length === 0 ? m("p", {
      className: "MpUserReviews-empty"
    }, this.t('empty')) : m("div", {
      className: "MpUserReviews-list"
    }, items.map(r => this.renderReview(r))));
  }
  renderReview(r) {
    const icon = r.type === 'product' ? 'fa-box' : r.type === 'received' ? 'fa-inbox' : 'fa-store';
    let target;
    if (r.type === 'product' && r.target_id) {
      target = m("a", {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.product', {
          id: r.target_id
        }),
        config: m.route.link
      }, r.target_name);
    } else if (r.type === 'received') {
      target = m("span", null, r.target_name || '?', " ", m("span", {
        className: "MpUserReviews-tag"
      }, this.t('received_label')));
    } else {
      target = m("span", null, r.target_name || '?');
    }
    const editing = this.editingId === r.id;
    return m("div", {
      className: "MpUserReviews-item",
      key: r.id
    }, m("span", {
      className: 'MpUserReviews-icon MpUserReviews-icon--' + r.type
    }, m("i", {
      className: 'fas ' + icon
    })), m("div", {
      className: "MpUserReviews-body"
    }, m("div", {
      className: "MpUserReviews-top"
    }, editing ? this.ratePicker() : this.stars(r.rating), m("span", {
      className: "MpUserReviews-target"
    }, target), r.created_at && m("span", {
      className: "MpUserReviews-date"
    }, flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4___default()(new Date(r.created_at))), this.canManage(r) && !editing && m("span", {
      className: "MpUserReviews-actions"
    }, m("button", {
      type: "button",
      className: "Button Button--link MpUserReviews-action",
      onclick: () => this.startEdit(r)
    }, this.t('edit')), m("button", {
      type: "button",
      className: "Button Button--link MpUserReviews-action MpUserReviews-action--danger",
      onclick: () => this.deleteReview(r)
    }, this.t('delete')))), editing ? m("div", {
      className: "MpUserReviews-edit"
    }, m("textarea", {
      className: "FormControl MpUserReviews-textarea",
      rows: 3,
      maxlength: 2000,
      placeholder: this.t('edit_placeholder'),
      value: this.editBody,
      oninput: e => this.editBody = e.target.value
    }), m("div", {
      className: "MpUserReviews-editActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary Button--sm",
      loading: this.saving,
      onclick: () => this.saveEdit(r)
    }, this.t('save')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--sm",
      disabled: this.saving,
      onclick: () => this.cancelEdit()
    }, this.t('cancel')))) : r.body && m("p", {
      className: "MpUserReviews-text"
    }, r.body)));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ReviewsProfileSection', ReviewsProfileSection);

/***/ },

/***/ "./src/forum/components/SellerAnalytics.tsx"
/*!**************************************************!*\
  !*** ./src/forum/components/SellerAnalytics.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerAnalytics)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");




/**
 * Painel de analytics de vendas do próprio vendedor, embutido em "Minha Loja":
 * faturamento bruto/líquido, comissão, pedidos, itens e clientes + top produtos,
 * com botão de export CSV. Os números vêm escopados por seller_id do backend.
 */
class SellerAnalytics extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "stats", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.load();
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.analytics.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', '/marketplace/my/seller-stats');
      this.stats = (_r$data = r.data) != null ? _r$data : null;
    } catch (_unused) {
      this.stats = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  money(v) {
    const currency = flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_currency') || 'BRL';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency
    }).format(v || 0);
  }
  view() {
    if (this.loading) {
      return m("section", {
        className: "MpStore-analytics"
      }, m("i", {
        className: "fas fa-circle-notch fa-spin"
      }), " ", this.t('loading'));
    }
    if (!this.stats) return null;
    const t = this.stats.totals;
    return m("section", {
      className: "MpStore-analytics"
    }, m("h3", null, this.t('title')), m("div", {
      className: "MpStore-analyticsGrid"
    }, this.card(this.t('gross'), this.money(t.gross)), this.card(this.t('net'), this.money(t.net)), this.card(this.t('commission'), this.money(t.commission)), this.card(this.t('orders'), String(t.orders)), this.card(this.t('units'), String(t.units)), this.card(this.t('customers'), String(t.customers))), this.stats.top_products.length > 0 && m("div", {
      className: "MpStore-analyticsTop"
    }, m("h4", null, this.t('top_products')), m("table", {
      className: "MarketplaceAdmin-table"
    }, m("tbody", null, this.stats.top_products.map(p => m("tr", {
      key: p.product_id
    }, m("td", null, p.product_name), m("td", null, this.t('units_n', {
      n: p.qty
    })), m("td", null, this.money(p.revenue))))))), m("div", {
      className: "MpStore-analyticsExport"
    }, m("a", {
      className: "Button",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + '/marketplace/my/sales-export'
    }, m("i", {
      className: "fas fa-file-csv"
    }), " ", this.t('export_csv'))));
  }
  card(label, value) {
    return m("div", {
      className: "MpStore-analyticsCard"
    }, m("span", {
      className: "MpStore-analyticsValue"
    }, value), m("span", {
      className: "MpStore-analyticsLabel"
    }, label));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/SellerAnalytics', SellerAnalytics);

/***/ },

/***/ "./src/forum/components/SellerApprovedNotification.tsx"
/*!*************************************************************!*\
  !*** ./src/forum/components/SellerApprovedNotification.tsx ***!
  \*************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerApprovedNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "sua loja foi aprovada". O subject e o proprio
 * destinatario (User); os dados de exibicao vem de content() (store_name +
 * username) para montar o link /u/{username}/seller.
 */
class SellerApprovedNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-store';
  }
  href() {
    var _this$attrs$notificat;
    const username = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.username;
    if (!username) return '#';
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.user_seller', {
      username
    });
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.seller_approved', {
      store: data.store_name
    });
  }
  excerpt() {
    var _store_name, _this$attrs$notificat2;
    return (_store_name = (_this$attrs$notificat2 = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat2.store_name) != null ? _store_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/SellerApprovedNotification', SellerApprovedNotification);

/***/ },

/***/ "./src/forum/components/SellerProductModal.tsx"
/*!*****************************************************!*\
  !*** ./src/forum/components/SellerProductModal.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerProductModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");

function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }





/** Tipo na UI; 'book' é açúcar para um produto digital ligado a um livro. */

/**
 * Editor de produto do vendedor com a mesma linguagem visual do form do admin
 * (abas Básico/Mídia/Entrega, dropzone, toggle e preview), porém restrito ao
 * que o vendedor controla: nome, preço, descrição, imagem (URL), ativo e o
 * arquivo digital. O tipo/visibilidade/loja são server-controlled.
 */
class SellerProductModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "form", {
      name: '',
      type: 'digital',
      category_id: 0,
      price: 0,
      shipping_cost: 0,
      stock: 0,
      description: '',
      image: '',
      package_name: '',
      github_repo: '',
      active: true,
      book_authors: '',
      book_format: 'ebook',
      book_language: ''
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "categories", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "importingGithub", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "githubStatus", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "githubRepos", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "ghStatusLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "ghReposLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "connectingGithub", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "screenshots", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadingShot", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "composerOn", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "digitalFile", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "imageFile", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "imagePreview", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadingFile", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadProgress", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "removingFile", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "fileRemoved", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "activeTab", 'basic');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "dragOver", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    const p = this.attrs.product;
    if (p) {
      var _p$book, _p$book2, _p$book3;
      // Produto com book_id é, na UI, do tipo "Livro" (digital por baixo).
      const isBook = !!p.book_id;
      this.form = {
        name: p.name || '',
        type: isBook ? 'book' : ['physical', 'digital', 'service'].includes(p.type || '') ? p.type : 'digital',
        category_id: p.category_id || 0,
        price: p.price || 0,
        shipping_cost: p.shipping_cost || 0,
        stock: p.stock || 0,
        description: p.description || '',
        image: p.image || '',
        package_name: p.package_name || '',
        github_repo: p.github_repo || '',
        active: !!p.active,
        book_authors: ((_p$book = p.book) == null ? void 0 : _p$book.authors) || '',
        book_format: ((_p$book2 = p.book) == null ? void 0 : _p$book2.format) || 'ebook',
        book_language: ((_p$book3 = p.book) == null ? void 0 : _p$book3.language) || ''
      };
      this.composerOn = !!p.package_name;
      this.screenshots = Array.isArray(p.screenshots) ? p.screenshots : [];
    }
    this.loadCategories();
  }

  /** Composer só aparece quando a feature está habilitada (espelha o gate da API). */
  isComposerEnabled() {
    return !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_composer_enabled');
  }
  async loadCategories() {
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/categories');
      this.categories = ((_r$data = r.data) != null ? _r$data : []).map(c => {
        var _ref, _c$name;
        return {
          id: Number(c.id),
          name: String((_ref = (_c$name = c.name) != null ? _c$name : c.title) != null ? _ref : '')
        };
      });
      if (!this.form.category_id && this.categories.length) this.form.category_id = this.categories[0].id;
      m.redraw();
    } catch (_unused) {
      this.categories = [];
    }
  }
  className() {
    return 'Modal--large MpSellerModal';
  }
  title() {
    return this.t(this.attrs.product ? 'edit_product' : 'new_product');
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.my_products.' + k, vars);
  }
  content() {
    return m("div", {
      className: "MpSellerModal-content"
    }, this.renderTabs(), m("div", {
      className: "MpSellerModal-panel"
    }, this.renderPanel()), this.renderFooter());
  }
  renderTabs() {
    const tabs = [{
      k: 'basic',
      icon: 'fa-info-circle',
      label: this.t('tab_basic')
    }, {
      k: 'media',
      icon: 'fa-image',
      label: this.t('tab_media')
    }];
    // Entrega (arquivo digital) existe para produto digital e para livro
    // (que é digital por baixo).
    if (this.form.type === 'digital' || this.form.type === 'book') {
      tabs.push({
        k: 'delivery',
        icon: 'fa-cloud-download-alt',
        label: this.t('tab_delivery')
      });
    }
    if (!tabs.find(t => t.k === this.activeTab)) this.activeTab = 'basic';
    return m("div", {
      className: "MpSellerModal-tabs"
    }, tabs.map(tab => m("button", {
      key: tab.k,
      type: "button",
      className: this.activeTab === tab.k ? 'active' : '',
      onclick: () => this.activeTab = tab.k
    }, m("i", {
      className: "fas ".concat(tab.icon)
    }), tab.label)));
  }
  renderPanel() {
    if (this.activeTab === 'media') return this.renderMedia();
    if (this.activeTab === 'delivery') return this.renderDelivery();
    return this.renderBasic();
  }
  renderBasic() {
    return m("div", null, this.renderTypeChooser(), m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_name')), m("input", {
      className: "FormControl",
      value: this.form.name,
      oninput: e => this.form.name = e.target.value
    })), this.categories.length > 0 && m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_category')), m("select", {
      className: "FormControl",
      value: String(this.form.category_id),
      onchange: e => this.form.category_id = Number(e.target.value)
    }, this.categories.map(c => m("option", {
      key: c.id,
      value: String(c.id)
    }, c.name)))), m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_price')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      value: this.form.price,
      oninput: e => this.form.price = Number(e.target.value)
    })), this.form.type === 'physical' && m("div", {
      className: "MpSellerModal-row2"
    }, m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_shipping')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      value: this.form.shipping_cost,
      oninput: e => this.form.shipping_cost = Number(e.target.value)
    })), m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_stock')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      value: this.form.stock,
      oninput: e => this.form.stock = Number(e.target.value)
    }))), this.form.type === 'book' && this.renderBookFields(), m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_description')), m("textarea", {
      className: "FormControl",
      rows: 4,
      value: this.form.description,
      oninput: e => this.form.description = e.target.value
    })), m("label", {
      className: "MpSellerModal-toggle"
    }, m("input", {
      type: "checkbox",
      checked: this.form.active,
      onchange: e => this.form.active = e.target.checked
    }), m("span", {
      className: "MpSellerModal-toggle-track"
    }), m("span", {
      className: "MpSellerModal-toggle-label"
    }, this.t('field_active'), m("small", null, this.t('field_active_hint')))));
  }
  renderBookFields() {
    const formats = ['ebook', 'pdf', 'epub', 'audiobook'];
    return m("div", {
      className: "MpSellerModal-book"
    }, m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_book_authors')), m("input", {
      className: "FormControl",
      value: this.form.book_authors,
      oninput: e => this.form.book_authors = e.target.value
    })), m("div", {
      className: "MpSellerModal-row2"
    }, m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_book_format')), m("select", {
      className: "FormControl",
      value: this.form.book_format,
      onchange: e => this.form.book_format = e.target.value
    }, formats.map(f => m("option", {
      key: f,
      value: f
    }, f)))), m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('field_book_language')), m("input", {
      className: "FormControl",
      value: this.form.book_language,
      oninput: e => this.form.book_language = e.target.value
    }))));
  }
  renderTypeChooser() {
    const opts = [{
      t: 'physical',
      icon: 'fa-box'
    }, {
      t: 'digital',
      icon: 'fa-cloud-download-alt'
    }, {
      t: 'service',
      icon: 'fa-concierge-bell'
    }, {
      t: 'book',
      icon: 'fa-book'
    }];
    return m("div", {
      className: "MpSellerModal-typeChooser"
    }, opts.map(o => m("label", {
      key: o.t,
      className: "MpSellerModal-typeOpt ".concat(this.form.type === o.t ? 'active' : '')
    }, m("input", {
      type: "radio",
      name: "mp-seller-type",
      checked: this.form.type === o.t,
      onchange: () => this.setType(o.t)
    }), m("i", {
      className: "fas ".concat(o.icon)
    }), m("span", {
      className: "MpSellerModal-typeOpt-text"
    }, m("strong", null, this.t('type_' + o.t)), m("small", null, this.t('type_' + o.t + '_hint'))))));
  }
  setType(t) {
    this.form.type = t;
    if (t !== 'physical') {
      this.form.shipping_cost = 0;
      this.form.stock = 0;
    }
    // Composer/GitHub só fazem sentido em digital "puro"; livro não usa.
    if (t !== 'digital') {
      this.composerOn = false;
      this.form.package_name = '';
      this.form.github_repo = '';
    }
    // Entrega existe para digital e livro; nos outros tipos volta pra Básico.
    if (t !== 'digital' && t !== 'book' && this.activeTab === 'delivery') {
      this.activeTab = 'basic';
    }
  }
  renderMedia() {
    const current = this.attrs.product;
    const preview = this.imagePreview || (current != null && current.image ? "/assets/marketplace/".concat(current.image) : null);
    return m("div", null, m("p", {
      className: "MpSellerModal-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), " ", this.t('image_hint_upload')), preview && m("div", {
      className: "MpSellerModal-imagePreview"
    }, m("img", {
      src: preview,
      alt: "",
      loading: "lazy",
      onerror: e => e.target.style.display = 'none'
    }), this.imageFile && m("button", {
      type: "button",
      className: "MpSellerModal-fileChip-remove",
      onclick: () => {
        this.imageFile = null;
        this.imagePreview = null;
      }
    }, m("i", {
      className: "fas fa-times"
    }))), m("label", {
      className: "MpSellerModal-dropzone ".concat(this.dragOver === 'image' ? 'dragover' : ''),
      ondragover: e => {
        e.preventDefault();
        this.dragOver = 'image';
      },
      ondragleave: () => this.dragOver = null,
      ondrop: e => {
        var _e$dataTransfer;
        e.preventDefault();
        this.dragOver = null;
        const f = (_e$dataTransfer = e.dataTransfer) == null || (_e$dataTransfer = _e$dataTransfer.files) == null ? void 0 : _e$dataTransfer[0];
        if (f) this.setImage(f);
      }
    }, m("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/gif,image/webp",
      onchange: e => {
        var _files;
        const f = (_files = e.target.files) == null ? void 0 : _files[0];
        if (f) this.setImage(f);
      }
    }), m("i", {
      className: "fas fa-image"
    }), m("strong", null, this.t('choose_image')), m("small", null, this.t('image_formats'))), this.renderScreenshots());
  }
  setImage(file) {
    this.imageFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview = reader.result;
      m.redraw();
    };
    reader.readAsDataURL(file);
  }
  renderScreenshots() {
    var _this$attrs$product;
    const id = (_this$attrs$product = this.attrs.product) == null ? void 0 : _this$attrs$product.id;
    return m("div", {
      className: "MpSellerModal-shots"
    }, m("label", {
      className: "MpSellerModal-shots-label"
    }, this.t('screenshots_title')), !id ? m("p", {
      className: "MpSellerModal-hint"
    }, this.t('screenshots_save_first')) : m('[', null, m("p", {
      className: "MpSellerModal-hint"
    }, this.t('screenshots_hint')), m("div", {
      className: "MpSellerModal-shots-grid"
    }, this.screenshots.map(s => m("div", {
      className: "MpSellerModal-shot",
      key: s
    }, m("img", {
      src: "/assets/marketplace/".concat(s),
      alt: "",
      loading: "lazy"
    }), m("button", {
      type: "button",
      className: "MpSellerModal-shot-remove",
      title: this.t('remove_screenshot'),
      onclick: () => this.removeScreenshot(s)
    }, m("i", {
      className: "fas fa-times"
    })))), this.screenshots.length < 12 && m("label", {
      className: "MpSellerModal-shot-add ".concat(this.uploadingShot ? 'is-uploading' : '')
    }, m("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/gif,image/webp",
      multiple: true,
      style: {
        display: 'none'
      },
      onchange: e => {
        const fs = e.target.files;
        if (fs && fs.length) this.addScreenshots(fs);
      }
    }), m("i", {
      className: this.uploadingShot ? 'fas fa-circle-notch fa-spin' : 'fas fa-plus'
    }), m("span", null, this.t('add_screenshot'))))));
  }
  async addScreenshots(files) {
    var _this$attrs$product2;
    const id = (_this$attrs$product2 = this.attrs.product) == null ? void 0 : _this$attrs$product2.id;
    if (!id) return;
    const slots = Math.max(0, 12 - this.screenshots.length);
    const list = Array.from(files).slice(0, slots);
    this.uploadingShot = true;
    m.redraw();
    for (const file of list) {
      const fd = new FormData();
      fd.append('file', file);
      try {
        var _r$data2;
        const res = await fetch(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/my/products/".concat(id, "/screenshots"), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-CSRF-Token': (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken
          },
          body: fd
        });
        if (!res.ok) throw new Error('upload_failed');
        const r = await res.json();
        if (Array.isArray(r == null || (_r$data2 = r.data) == null ? void 0 : _r$data2.screenshots)) this.screenshots = r.data.screenshots;
      } catch (_unused2) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'error'
        }, this.t('screenshot_upload_failed'));
      }
    }
    this.uploadingShot = false;
    m.redraw();
  }
  async removeScreenshot(filename) {
    var _this$attrs$product3;
    const id = (_this$attrs$product3 = this.attrs.product) == null ? void 0 : _this$attrs$product3.id;
    if (!id) return;
    try {
      var _r$data3;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/my/products/".concat(id, "/screenshots"), {
        filename
      });
      this.screenshots = Array.isArray(r == null || (_r$data3 = r.data) == null ? void 0 : _r$data3.screenshots) ? r.data.screenshots : this.screenshots.filter(s => s !== filename);
      m.redraw();
    } catch (_unused3) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('screenshot_upload_failed'));
    }
  }
  renderDelivery() {
    const current = this.attrs.product;
    return m("div", null, m("p", {
      className: "MpSellerModal-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), " ", this.t('delivery_hint')), this.digitalFile ? m("div", {
      className: "MpSellerModal-fileChip"
    }, m("i", {
      className: "fas fa-file-archive"
    }), m("div", {
      className: "MpSellerModal-fileChip-info"
    }, m("strong", null, this.digitalFile.name), m("small", null, this.formatSize(this.digitalFile.size))), m("button", {
      type: "button",
      className: "MpSellerModal-fileChip-remove",
      onclick: () => this.digitalFile = null
    }, m("i", {
      className: "fas fa-times"
    }))) : current != null && current.has_file && !this.fileRemoved ? m("div", {
      className: "MpSellerModal-fileChip"
    }, m("i", {
      className: "fas fa-file-alt"
    }), m("div", {
      className: "MpSellerModal-fileChip-info"
    }, m("strong", null, current.original_filename || this.t('current_file')), m("small", null, this.t('replace_hint'))), m("button", {
      type: "button",
      className: "MpSellerModal-fileChip-remove",
      title: this.t('remove_file'),
      disabled: this.removingFile,
      onclick: () => this.deleteFile(current.id)
    }, m("i", {
      className: this.removingFile ? 'fas fa-spinner fa-spin' : 'fas fa-trash'
    }))) : null, m("label", {
      className: "MpSellerModal-dropzone ".concat(this.dragOver === 'digital' ? 'dragover' : ''),
      ondragover: e => {
        e.preventDefault();
        this.dragOver = 'digital';
      },
      ondragleave: () => this.dragOver = null,
      ondrop: e => {
        var _e$dataTransfer2;
        e.preventDefault();
        this.dragOver = null;
        const f = (_e$dataTransfer2 = e.dataTransfer) == null || (_e$dataTransfer2 = _e$dataTransfer2.files) == null ? void 0 : _e$dataTransfer2[0];
        if (f) this.digitalFile = f;
      }
    }, m("input", {
      type: "file",
      onchange: e => {
        var _files$, _files2;
        return this.digitalFile = (_files$ = (_files2 = e.target.files) == null ? void 0 : _files2[0]) != null ? _files$ : null;
      }
    }), m("i", {
      className: "fas fa-file-upload"
    }), m("strong", null, this.t('choose_file')), m("small", null, this.t('file_hint'))), this.isComposerEnabled() && this.renderComposer(), this.uploadingFile && m("div", {
      className: "MpSellerModal-progress"
    }, m("span", {
      style: {
        width: this.uploadProgress + '%'
      }
    }), m("small", null, this.uploadProgress, "%")));
  }
  renderComposer() {
    const oauthConfigured = !!flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_github_oauth_configured');
    return m("div", {
      className: "MpSellerModal-composer"
    }, m("label", {
      className: "MpSellerModal-toggle"
    }, m("input", {
      type: "checkbox",
      checked: this.composerOn,
      onchange: e => {
        this.composerOn = e.target.checked;
        if (!this.composerOn) {
          this.form.package_name = '';
          this.form.github_repo = '';
        }
      }
    }), m("span", {
      className: "MpSellerModal-toggle-track"
    }), m("span", {
      className: "MpSellerModal-toggle-label"
    }, this.t('composer_toggle'), m("small", null, this.t('composer_hint')))), this.composerOn && m("div", {
      className: "MpSellerModal-composerFields"
    }, m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('package_name')), m("input", {
      className: "FormControl",
      placeholder: "vendor/pacote",
      value: this.form.package_name,
      oninput: e => this.form.package_name = e.target.value.toLowerCase().replace(/[^a-z0-9._\-/]/g, '')
    }), m("small", {
      className: "MpSellerModal-hint"
    }, this.t('package_name_hint'))), oauthConfigured && this.renderGithubSection()));
  }
  async importGithub(id) {
    this.importingGithub = true;
    m.redraw();
    try {
      var _r$data$imported, _r$data4;
      // Persiste o repo antes de sincronizar — o backend lê o valor salvo.
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/my/products/".concat(id), {
        type: 'digital',
        package_name: this.form.package_name,
        github_repo: this.form.github_repo
      });
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/my/products/".concat(id, "/github/import"), {
        force: false
      });
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('github_imported', {
        n: (_r$data$imported = r == null || (_r$data4 = r.data) == null ? void 0 : _r$data4.imported) != null ? _r$data$imported : 0
      }));
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'github_import_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code, {
        fallback: this.t('github_import_failed')
      }));
    } finally {
      this.importingGithub = false;
      m.redraw();
    }
  }
  renderGithubSection() {
    var _this$attrs$product4;
    if (!this.ghStatusLoaded) {
      this.loadGithubStatus();
      return m("div", {
        className: "MpSellerModal-hint"
      }, m("i", {
        className: "fas fa-circle-notch fa-spin"
      }), " ", this.t('loading'));
    }
    const st = this.githubStatus;
    const id = (_this$attrs$product4 = this.attrs.product) == null ? void 0 : _this$attrs$product4.id;
    if (!(st != null && st.connected)) {
      return m("div", {
        className: "MpSellerModal-github"
      }, m("p", {
        className: "MpSellerModal-hint"
      }, m("i", {
        className: "fab fa-github"
      }), " ", this.t('github_connect_hint')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
        className: "Button",
        icon: "fab fa-github",
        loading: this.connectingGithub,
        onclick: () => this.connectGithub()
      }, this.t('github_connect')));
    }
    if (!this.ghReposLoaded) this.loadGithubRepos();
    return m("div", {
      className: "MpSellerModal-github"
    }, m("p", {
      className: "MpSellerModal-hint"
    }, m("i", {
      className: "fab fa-github"
    }), " ", this.t('github_connected_as', {
      login: st.login
    }), ' ', m("button", {
      type: "button",
      className: "MpSellerModal-linkBtn",
      onclick: () => this.disconnectGithub()
    }, this.t('github_disconnect'))), m("div", {
      className: "MpSellerModal-field"
    }, m("label", null, this.t('github_repo')), this.githubRepos.length > 0 ? m("select", {
      className: "FormControl",
      value: this.form.github_repo,
      onchange: e => this.form.github_repo = e.target.value
    }, [m("option", {
      key: "__static",
      value: ""
    }, this.t('github_repo_choose')),
    // Repo já vinculado que não veio na lista carregada (lista
    // paginada, token expirado, repo renomeado): injeta como opção
    // para o select mostrar a seleção salva em vez do placeholder.
    ...(this.form.github_repo && !this.githubRepos.some(r => r.full_name === this.form.github_repo) ? [m("option", {
      key: "__saved",
      value: this.form.github_repo
    }, this.form.github_repo)] : []), ...this.githubRepos.map(r => m("option", {
      key: r.full_name,
      value: r.full_name
    }, r.full_name, r.private ? ' \u{1F512}' : ''))]) : m("input", {
      className: "FormControl",
      placeholder: "owner/repo",
      value: this.form.github_repo,
      oninput: e => this.form.github_repo = e.target.value.replace(/[^A-Za-z0-9._\-/]/g, '')
    }), m("small", {
      className: "MpSellerModal-hint"
    }, this.t('github_repo_hint'))), id ? m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      icon: "fab fa-github",
      loading: this.importingGithub,
      disabled: !this.form.github_repo.trim(),
      onclick: () => this.importGithub(id)
    }, this.t('github_import')) : m("small", {
      className: "MpSellerModal-hint"
    }, this.t('github_save_first')));
  }
  async loadGithubStatus() {
    this.ghStatusLoaded = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/seller-github/status');
      this.githubStatus = r.data;
    } catch (_unused4) {
      this.githubStatus = null;
    }
    m.redraw();
  }
  async loadGithubRepos() {
    this.ghReposLoaded = true;
    try {
      var _r$data5;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/seller-github/repos');
      this.githubRepos = (_r$data5 = r.data) != null ? _r$data5 : [];
    } catch (_unused5) {
      this.githubRepos = [];
    }
    m.redraw();
  }
  async connectGithub() {
    this.connectingGithub = true;
    m.redraw();
    try {
      var _r$data6;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/seller-github/authorize');
      if (r != null && (_r$data6 = r.data) != null && _r$data6.url) {
        window.location.href = r.data.url;
        return;
      }
    } catch (e) {
      var _e$response2;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t((e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'github_connect_failed', {
        fallback: this.t('github_connect_failed')
      }));
    }
    this.connectingGithub = false;
    m.redraw();
  }
  async disconnectGithub() {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/seller-github/disconnect');
      this.githubStatus = this.githubStatus ? _objectSpread(_objectSpread({}, this.githubStatus), {}, {
        connected: false,
        login: ''
      }) : null;
      this.githubRepos = [];
      this.ghReposLoaded = false;
      this.form.github_repo = '';
      m.redraw();
    } catch (_unused6) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('github_import_failed'));
    }
  }
  renderFooter() {
    return m("div", {
      className: "MpSellerModal-foot"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.saving,
      onclick: () => this.onsave()
    }, m("i", {
      className: "fas fa-save"
    }), " ", this.t('save')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--text",
      onclick: () => this.hide()
    }, this.t('cancel')));
  }
  onsubmit(e) {
    e.preventDefault();
    this.onsave();
  }
  async onsave() {
    var _this$attrs$product5;
    const name = this.form.name.trim();
    if (!name) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('name_required'));
      this.activeTab = 'basic';
      return;
    }
    this.saving = true;
    m.redraw();
    let id = (_this$attrs$product5 = this.attrs.product) == null ? void 0 : _this$attrs$product5.id;
    try {
      // Livro é digital por baixo: manda type=digital + os metadados do livro.
      const isBook = this.form.type === 'book';
      const payload = {
        name,
        type: isBook ? 'digital' : this.form.type,
        price: this.form.price,
        description: this.form.description,
        active: this.form.active
      };
      if (isBook) {
        payload.book = {
          authors: this.form.book_authors.trim(),
          format: this.form.book_format,
          language: this.form.book_language.trim()
        };
      }
      if (this.form.category_id) payload.category_id = this.form.category_id;
      if (this.form.type === 'physical') {
        payload.shipping_cost = this.form.shipping_cost;
        payload.stock = this.form.stock;
      }
      if (this.form.type === 'digital' && this.isComposerEnabled()) {
        payload.package_name = this.composerOn ? this.form.package_name : '';
        // O repo do GitHub serve para importar versões independente do toggle de
        // composer, então é enviado sempre com o valor atual do campo — nunca
        // zerado ao desligar o composer (era o que apagava o vínculo salvo).
        payload.github_repo = this.form.github_repo || '';
      }
      if (id) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/my/products/".concat(id), payload);
      } else {
        var _r$data7;
        const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/my/products', payload);
        id = r == null || (_r$data7 = r.data) == null ? void 0 : _r$data7.id;
      }
    } catch (err) {
      var _err$response;
      this.saving = false;
      m.redraw();
      const code = (err == null || (_err$response = err.response) == null ? void 0 : _err$response.error) || 'save_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code, {
        fallback: this.t('save_failed')
      }));
      return;
    }

    // Produto salvo. O arquivo é enviado depois de existir o id; uma falha aqui
    // não desfaz o produto — avisamos mas seguimos.
    if (this.digitalFile && id) {
      try {
        await this.uploadFile(id, this.digitalFile);
      } catch (_unused7) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'error'
        }, this.t('file_upload_failed'));
      }
    }
    if (this.imageFile && id) {
      try {
        await this.uploadImage(id, this.imageFile);
      } catch (_unused8) {
        flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'error'
        }, this.t('image_upload_failed'));
      }
    }
    this.saving = false;
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
      type: 'success'
    }, this.t('saved'));
    this.attrs.onSaved();
    this.hide();
  }
  async deleteFile(id) {
    this.removingFile = true;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/my/products/".concat(id, "/file"));
      this.fileRemoved = true;
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('file_removed'));
    } catch (_unused9) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('remove_file_failed'));
    } finally {
      this.removingFile = false;
      m.redraw();
    }
  }
  async uploadImage(id, file) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/my/products/".concat(id, "/image"), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-CSRF-Token': (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken
      },
      body: fd
    });
    if (!res.ok) throw new Error('image_upload_failed');
  }
  uploadFile(id, file) {
    return new Promise((resolve, reject) => {
      this.uploadingFile = true;
      this.uploadProgress = 0;
      m.redraw();
      const fd = new FormData();
      fd.append('file', file);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/my/products/".concat(id, "/file"));
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-CSRF-Token', (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken);
      xhr.upload.onprogress = ev => {
        if (ev.lengthComputable) {
          this.uploadProgress = Math.round(ev.loaded / ev.total * 100);
          m.redraw();
        }
      };
      xhr.onload = () => {
        this.uploadingFile = false;
        m.redraw();
        if (xhr.status >= 200 && xhr.status < 300) resolve();else reject(new Error('upload_failed'));
      };
      xhr.onerror = () => {
        this.uploadingFile = false;
        m.redraw();
        reject(new Error('upload_failed'));
      };
      xhr.send(fd);
    });
  }
  formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/SellerProductModal', SellerProductModal);

/***/ },

/***/ "./src/forum/components/SellerProfileSection.tsx"
/*!*******************************************************!*\
  !*** ./src/forum/components/SellerProfileSection.tsx ***!
  \*******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerProfileSection)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/helpers/humanTime */ "flarum/common/helpers/humanTime");
/* harmony import */ var flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var _StoreVerifiedBadge__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./StoreVerifiedBadge */ "./src/forum/components/StoreVerifiedBadge.tsx");









/**
 * Seção "Vendedor" embutida no perfil do usuário (substitui a página /loja/{slug}):
 * nota média, vitrine de produtos e as avaliações aprovadas. Quem comprou do
 * vendedor pode avaliar (uma vez, sujeito à aprovação do admin). Não renderiza
 * nada se o usuário não for um vendedor ativo.
 */
class SellerProfileSection extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notSeller", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "data", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "fetchedFor", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draftRating", 5);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draftBody", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draftProduct", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "sending", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "brokenImages", new Set());
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "watchTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "watchPolls", 0);
    // Handler unico (referencia estavel) p/ poder remover no onremove.
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "visHandler", () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') this.refreshVerified();
    });
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.seller_profile.' + k, vars);
  }
  oncreate(vnode) {
    super.oncreate(vnode);
    // "Tempo real" sem push (o forum nao tem Pusher): re-le o status de
    // verificacao quando a aba volta ao foco — qualquer visitante ve o selo
    // aparecer ao voltar pra cá, logo apos o admin verificar.
    document.addEventListener('visibilitychange', this.visHandler);
    window.addEventListener('focus', this.visHandler);
    // E enquanto o PROPRIO dono olha o estande à espera da aprovacao, um poll
    // gentil faz o selo surgir "na hora", sem reload. Só o dono paga esse
    // custo; ele para sozinho quando verifica (refreshVerified) ou ao sair.
    this.watchTimer = setInterval(() => this.watchTick(), 25000);
  }
  onremove(vnode) {
    var _super$onremove;
    document.removeEventListener('visibilitychange', this.visHandler);
    window.removeEventListener('focus', this.visHandler);
    if (this.watchTimer) clearInterval(this.watchTimer);
    (_super$onremove = super.onremove) == null || _super$onremove.call(this, vnode);
  }

  /** O visitante atual é o dono deste estande? (vendedor olhando o próprio perfil) */
  isOwner() {
    const u = this.attrs.user;
    const me = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user;
    return !!me && !!u && typeof u.id === 'function' && Number(me.id()) === Number(u.id());
  }
  watchTick() {
    // Só o dono, aba visível, ainda não verificado e dentro do teto (~16min).
    if (!this.data || this.data.store.verified || !this.isOwner()) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (this.watchPolls >= 40) return;
    this.watchPolls++;
    this.refreshVerified();
  }

  /** Re-lê só o selo da loja e o acende ao vivo. No-op se já verificado. */
  refreshVerified() {
    const u = this.attrs.user;
    if (!u || typeof u.id !== 'function' || !this.data || this.data.store.verified) return;
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/sellers/by-user/' + Number(u.id())).then(r => {
      var _r$data;
      if (r != null && (_r$data = r.data) != null && (_r$data = _r$data.store) != null && _r$data.verified && this.data && !this.data.store.verified) {
        this.data.store.verified = true;
        m.redraw();
      }
    }).catch(() => {
      /* offline/404: tenta de novo no próximo foco/tick */
    });
  }

  /** Carrega os dados do vendedor uma vez por usuário (o perfil carrega o user async). */
  ensureLoaded(userId) {
    if (!userId || this.fetchedFor === userId) return;
    this.fetchedFor = userId;
    this.loading = true;
    this.notSeller = false;
    this.data = null;
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/sellers/by-user/' + userId).then(r => {
      var _this$data;
      this.data = r.data;
      if ((_this$data = this.data) != null && _this$data.my_review) {
        var _this$data$my_review$;
        this.draftRating = this.data.my_review.rating;
        this.draftBody = (_this$data$my_review$ = this.data.my_review.body) != null ? _this$data$my_review$ : '';
      }
    }).catch(e => {
      if ((e == null ? void 0 : e.status) === 404) this.notSeller = true;
    }).then(() => {
      this.loading = false;
      m.redraw();
    });
  }
  async submitReview() {
    if (!this.data) return;
    this.sending = true;
    m.redraw();
    try {
      var _user;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/sellers/".concat(this.data.store.id, "/reviews"), {
        rating: this.draftRating,
        body: this.draftBody,
        product_id: this.draftProduct
      });
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('sent'));
      this.draftProduct = null;
      this.fetchedFor = 0;
      this.ensureLoaded(Number((_user = this.attrs.user) == null ? void 0 : _user.id()));
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) === 'purchase_required' ? 'purchase_required' : 'review_failed';
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }
  async deleteReview() {
    var _this$data2;
    if (!((_this$data2 = this.data) != null && _this$data2.my_review)) return;
    if (!confirm(this.t('confirm_delete'))) return;
    const reviewId = this.data.my_review.id;
    this.sending = true;
    m.redraw();
    try {
      var _user2;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/seller-reviews/".concat(reviewId));
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('deleted'));
      this.draftRating = 5;
      this.draftBody = '';
      this.draftProduct = null;
      this.fetchedFor = 0;
      this.ensureLoaded(Number((_user2 = this.attrs.user) == null ? void 0 : _user2.id()));
    } catch (e) {
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('review_failed'));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }
  stars(rating) {
    return m("span", {
      className: "MpSellerProfile-stars"
    }, [1, 2, 3, 4, 5].map(n => m("i", {
      key: n,
      className: 'fas fa-star' + (n <= rating ? ' is-on' : '')
    })));
  }
  view() {
    var _d$store$sales_count;
    const user = this.attrs.user;
    if (!user || typeof user.id !== 'function') return null;
    this.ensureLoaded(Number(user.id()));

    // Carregando: mostra skeleton em vez de tela em branco.
    if (!this.data && this.loading && !this.notSeller) {
      return m("section", {
        className: "MpSellerProfile"
      }, m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_7__["default"], {
        variant: "detail"
      }));
    }
    if (this.notSeller || !this.data) return null;
    const d = this.data;
    return m("section", {
      className: "MpSellerProfile MpSellerProfile--editorial"
    }, m("header", {
      className: "MpSellerProfile-id"
    }, m("span", {
      className: "MpSellerProfile-avatar"
    }, d.store.logo ? m("img", {
      src: this.logoUrl(d.store.logo),
      alt: d.store.store_name
    }) : m("i", {
      className: "fas fa-store"
    })), m("h2", {
      className: "MpSellerProfile-name"
    }, m("span", {
      className: "MpSellerProfile-nameText"
    }, d.store.store_name), d.store.verified && m(_StoreVerifiedBadge__WEBPACK_IMPORTED_MODULE_8__["default"], null)), m("div", {
      className: "MpSellerProfile-meta"
    }, this.stars(Math.round(d.store.rating_avg)), m("span", {
      className: "MpSellerProfile-ratingNum"
    }, d.store.rating_avg.toFixed(1), " \xB7 ", d.store.rating_count, " ", this.t('reviews_label'), d.store.member_since ? " \xB7 ".concat(this.t('member_since', {
      year: d.store.member_since
    })) : '')), m("div", {
      className: "MpSellerProfile-statline"
    }, m("span", null, m("strong", null, d.products.length), " ", this.t('stat_products')), m("span", {
      className: "MpSellerProfile-statDot"
    }), m("span", null, m("strong", null, (_d$store$sales_count = d.store.sales_count) != null ? _d$store$sales_count : 0), " ", this.t('stat_sales')), m("span", {
      className: "MpSellerProfile-statDot"
    }), m("span", null, m("strong", null, d.store.rating_avg.toFixed(1)), " ", this.t('stat_rating'))), d.store.bio && m("p", {
      className: "MpSellerProfile-bio"
    }, d.store.bio), !!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user && !this.isOwner() && m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.messages') + '?seller=' + d.store.id,
      config: m.route.link,
      className: "Button MpSellerProfile-contact"
    }, m("i", {
      className: "fas fa-comments"
    }), " ", this.t('contact_store'))), d.products.length > 0 && m("div", {
      className: "MpSellerProfile-block"
    }, m("div", {
      className: "MpSellerProfile-blockHead"
    }, m("h4", {
      className: "MpSellerProfile-subtitle"
    }, this.t('products_title')), m("span", {
      className: "MpSellerProfile-count"
    }, d.products.length)), m("div", {
      className: "MpSellerProfile-grid"
    }, d.products.map(p => this.renderProduct(p, p.id === this.featuredProductId())))), m("div", {
      className: "MpSellerProfile-block"
    }, m("div", {
      className: "MpSellerProfile-blockHead"
    }, m("h4", {
      className: "MpSellerProfile-subtitle"
    }, this.t('reviews_title')), d.reviews.length > 0 && m("span", {
      className: "MpSellerProfile-count"
    }, d.reviews.length)), d.can_review && this.renderForm(), d.reviews.length === 0 ? m("p", {
      className: "MpSellerProfile-empty"
    }, this.t('no_reviews')) : m("div", {
      className: "MpSellerProfile-reviews"
    }, d.reviews.map(r => this.renderReview(r)))));
  }

  /** URL do logo: filename do upload vira /assets/marketplace/...; URL/data fica como está. */
  logoUrl(logo) {
    return /^(https?:|data:|\/)/.test(logo) ? logo : '/assets/marketplace/' + logo;
  }

  /** Produto em destaque = o mais vendido (com ao menos 1 venda). */
  featuredProductId() {
    let id = 0;
    let best = 0;
    for (const p of (_this$data$products = (_this$data3 = this.data) == null ? void 0 : _this$data3.products) != null ? _this$data$products : []) {
      var _this$data$products, _this$data3, _p$sales;
      const s = (_p$sales = p.sales) != null ? _p$sales : 0;
      if (s > best) {
        best = s;
        id = p.id;
      }
    }
    return id;
  }
  renderProduct(p, featured) {
    var _p$sales2, _p$sales3, _p$sales4;
    return m("a", {
      key: p.id,
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.product', {
        id: p.id
      }),
      config: m.route.link,
      className: "MpSellerProfile-card"
    }, m("div", {
      className: "MpSellerProfile-cover"
    }, featured && m("span", {
      className: "MpSellerProfile-coverTag"
    }, this.t('featured')), p.image && !this.brokenImages.has(p.id) ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: p.name,
      onerror: () => {
        this.brokenImages.add(p.id);
        m.redraw();
      }
    }) : m("i", {
      className: "fas fa-box"
    })), m("div", {
      className: "MpSellerProfile-cardBody"
    }, m("span", {
      className: "MpSellerProfile-cardName"
    }, p.name), (p.rating || ((_p$sales2 = p.sales) != null ? _p$sales2 : 0) > 0) && m("span", {
      className: "MpSellerProfile-cardMeta"
    }, p.rating ? m("span", {
      className: "MpSellerProfile-cardRate"
    }, m("i", {
      className: "fas fa-star"
    }), " ", p.rating.toFixed(1)) : null, p.rating && ((_p$sales3 = p.sales) != null ? _p$sales3 : 0) > 0 ? m("span", {
      className: "MpSellerProfile-dot"
    }) : null, ((_p$sales4 = p.sales) != null ? _p$sales4 : 0) > 0 ? m("span", null, this.t('sales_count', {
      count: p.sales
    })) : null), m("strong", {
      className: "MpSellerProfile-cardPrice"
    }, p.price > 0 ? (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_6__.formatMoney)(p.price) : this.t('free'))));
  }
  renderForm() {
    var _this$data4, _this$data5, _this$draftProduct, _this$data6;
    return m("div", {
      className: "MpSellerProfile-form"
    }, m("h5", {
      className: "MpSellerProfile-formTitle"
    }, (_this$data4 = this.data) != null && _this$data4.my_review ? this.t('edit_review') : this.t('write_review')), m("div", {
      className: "MpSellerProfile-ratePick"
    }, [1, 2, 3, 4, 5].map(n => m("i", {
      key: n,
      className: 'fas fa-star' + (n <= this.draftRating ? ' is-on' : ''),
      onclick: () => this.draftRating = n
    }))), (_this$data5 = this.data) != null && (_this$data5 = _this$data5.my_purchases) != null && _this$data5.length ? m("label", {
      className: "MpSellerProfile-formField"
    }, m("span", {
      className: "MpSellerProfile-formLabel"
    }, this.t('review_product_label')), m("select", {
      className: "FormControl",
      value: String((_this$draftProduct = this.draftProduct) != null ? _this$draftProduct : ''),
      onchange: e => {
        const v = e.target.value;
        this.draftProduct = v ? Number(v) : null;
      }
    }, [m("option", {
      key: "__none",
      value: ""
    }, this.t('review_product_none')), ...this.data.my_purchases.map(p => m("option", {
      key: p.id,
      value: String(p.id)
    }, p.name))])) : null, m("textarea", {
      className: "FormControl MpSellerProfile-textarea",
      rows: 3,
      maxlength: 2000,
      placeholder: this.t('review_placeholder'),
      value: this.draftBody,
      oninput: e => this.draftBody = e.target.value
    }), m("div", {
      className: "MpSellerProfile-formActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.sending,
      onclick: () => this.submitReview()
    }, this.t('submit')), (_this$data6 = this.data) != null && _this$data6.my_review ? m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--danger MpSellerProfile-deleteBtn",
      disabled: this.sending,
      onclick: () => this.deleteReview()
    }, this.t('delete_review')) : null), m("p", {
      className: "MpSellerProfile-formHint"
    }, this.t('moderation_hint')));
  }
  renderReview(r) {
    var _r$author, _r$author2;
    const name = ((_r$author = r.author) == null ? void 0 : _r$author.display_name) || ((_r$author2 = r.author) == null ? void 0 : _r$author2.username) || '?';
    return m("div", {
      className: "MpSellerProfile-review",
      key: r.id
    }, m("span", {
      className: "MpSellerProfile-reviewAvatar"
    }, name.charAt(0).toUpperCase()), m("div", {
      className: "MpSellerProfile-reviewMain"
    }, m("div", {
      className: "MpSellerProfile-reviewTop"
    }, m("span", {
      className: "MpSellerProfile-reviewName"
    }, name), r.created_at && m("span", {
      className: "MpSellerProfile-reviewDate"
    }, flarum_common_helpers_humanTime__WEBPACK_IMPORTED_MODULE_4___default()(new Date(r.created_at))), this.stars(r.rating)), r.product_name && r.product_id ? m("a", {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.product', {
        id: r.product_id
      }),
      config: m.route.link,
      className: "MpSellerProfile-reviewProduct"
    }, this.t('review_about_product', {
      product: r.product_name
    })) : null, r.body && m("p", {
      className: "MpSellerProfile-reviewText"
    }, r.body), r.seller_reply && m("div", {
      className: "MpSellerProfile-reply"
    }, m("span", {
      className: "MpSellerProfile-replyLabel"
    }, this.t('seller_reply_label')), m("p", null, r.seller_reply))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/SellerProfileSection', SellerProfileSection);

/***/ },

/***/ "./src/forum/components/SellerReviewApprovedNotification.tsx"
/*!*******************************************************************!*\
  !*** ./src/forum/components/SellerReviewApprovedNotification.tsx ***!
  \*******************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerReviewApprovedNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "sua avaliacao foi publicada". O subject e o proprio
 * destinatario (User); content() traz store_name + username do dono da loja
 * para montar o link /u/{username}/seller.
 */
class SellerReviewApprovedNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-star';
  }
  href() {
    var _this$attrs$notificat;
    const username = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.username;
    if (!username) return '#';
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.user_seller', {
      username
    });
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.seller_review_approved', {
      store: data.store_name
    });
  }
  excerpt() {
    var _store_name, _this$attrs$notificat2;
    return (_store_name = (_this$attrs$notificat2 = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat2.store_name) != null ? _store_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/SellerReviewApprovedNotification', SellerReviewApprovedNotification);

/***/ },

/***/ "./src/forum/components/SellerVerifiedNotification.tsx"
/*!*************************************************************!*\
  !*** ./src/forum/components/SellerVerifiedNotification.tsx ***!
  \*************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerVerifiedNotification)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/components/Notification */ "flarum/forum/components/Notification");
/* harmony import */ var flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1__);



/**
 * Renderiza o alerta "sua loja foi verificada" (o admin acendeu o selo). O
 * subject e o proprio destinatario (User); store_name + username vem de
 * content() para montar o texto e o link /u/{username}/seller.
 */
class SellerVerifiedNotification extends (flarum_forum_components_Notification__WEBPACK_IMPORTED_MODULE_1___default()) {
  icon() {
    return 'fas fa-circle-check';
  }
  href() {
    var _this$attrs$notificat;
    const username = (_this$attrs$notificat = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat.username;
    if (!username) return '#';
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route('marketplace.user_seller', {
      username
    });
  }
  content() {
    var _ref;
    const data = (_ref = this.attrs.notification.content()) != null ? _ref : {};
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.notifications.seller_verified', {
      store: data.store_name
    });
  }
  excerpt() {
    var _store_name, _this$attrs$notificat2;
    return (_store_name = (_this$attrs$notificat2 = this.attrs.notification.content()) == null ? void 0 : _this$attrs$notificat2.store_name) != null ? _store_name : '';
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/SellerVerifiedNotification', SellerVerifiedNotification);

/***/ },

/***/ "./src/forum/components/ShopPage.tsx"
/*!*******************************************!*\
  !*** ./src/forum/components/ShopPage.tsx ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ShopPage)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _MpNavHelper__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./MpNavHelper */ "./src/forum/components/MpNavHelper.tsx");
/* harmony import */ var _DiscoverView__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./DiscoverView */ "./src/forum/components/DiscoverView.tsx");






/**
 * Loja: shell fino que monta a barra de navegação MP + o DiscoverView (que faz
 * todo o carregamento e a renderização — produtos, bundles, filtros, paginação).
 * O ShopPage não busca dados por si: delega ao DiscoverView para não duplicar
 * chamadas de API.
 */
class ShopPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_1___default()) {
  oninit(vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MarketplaceShopPage MpShop-body';
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().setTitle(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.discover.title')));
  }
  view() {
    return m("div", null, (0,_MpNavHelper__WEBPACK_IMPORTED_MODULE_3__.MpNavHelper)(), m(_DiscoverView__WEBPACK_IMPORTED_MODULE_4__["default"], null));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/ShopPage', ShopPage);

/***/ },

/***/ "./src/forum/components/StoreVerifiedBadge.tsx"
/*!*****************************************************!*\
  !*** ./src/forum/components/StoreVerifiedBadge.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ StoreVerifiedBadge)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/utils/extractText */ "flarum/common/utils/extractText");
/* harmony import */ var flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_verified_getBadgeSvg__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/verified/getBadgeSvg */ "./src/common/verified/getBadgeSvg.ts");




/**
 * Selo de "loja verificada" (verificacao da LOJA pelo admin, distinta da conta).
 * Usa o MESMO icone padrao da extensao verified (getBadgeSvg) e a mesma estrutura
 * de popover (classes VerifiedPopover-*), herdando a cor padrao do Flarum
 * (--primary-color). O conteudo do popover e proprio da loja. Posicionamento
 * (canto do avatar, popover pra baixo) vem do CSS .MpStoreVerified.
 */
class StoreVerifiedBadge extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default()) {
  view() {
    const title = flarum_common_utils_extractText__WEBPACK_IMPORTED_MODULE_2___default()(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.seller_profile.verified_title'));
    const desc = flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.seller_profile.verified_desc');

    // SVG do selo padrao da verified, ja sanitizado (allowlist DOMParser).
    // Dois vnodes distintos (badge + header do popover) precisam de trust separado.
    const svg = (0,_common_verified_getBadgeSvg__WEBPACK_IMPORTED_MODULE_3__["default"])(null);
    const badge = m.trust(svg); // nosemgrep: flarum-v2-m-trust
    const headerIcon = m.trust(svg); // nosemgrep: flarum-v2-m-trust

    return m("span", {
      className: "VerifiedPopover-anchor MpStoreVerified",
      tabIndex: 0,
      "aria-label": title
    }, m("span", {
      className: "VerifiedBadge VerifiedBadge--inAnchor",
      role: "img",
      "aria-label": title
    }, badge), m("span", {
      className: "VerifiedPopover",
      role: "tooltip"
    }, m("span", {
      className: "VerifiedPopover-arrow",
      "aria-hidden": "true"
    }), m("span", {
      className: "VerifiedPopover-header"
    }, m("span", {
      className: "VerifiedPopover-headerIcon"
    }, headerIcon), m("span", {
      className: "VerifiedPopover-headerText"
    }, desc))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/StoreVerifiedBadge', StoreVerifiedBadge);

/***/ },

/***/ "./src/forum/components/TicketPage.tsx"
/*!*********************************************!*\
  !*** ./src/forum/components/TicketPage.tsx ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ TicketPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Page */ "flarum/common/components/Page");
/* harmony import */ var flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _MpSkeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./MpSkeleton */ "./src/forum/components/MpSkeleton.tsx");
/* harmony import */ var qrcode__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! qrcode */ "./node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode/lib/browser.js");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../utils/loginGuard */ "./src/forum/utils/loginGuard.tsx");







/**
 * Página /my/ticket/{id} — visualização do ingresso/asset único do
 * comprador. Mostra:
 *   - Nome do produto + data da compra
 *   - QR code apontando pro magic-link do PDF/asset
 *   - Botão "Abrir/baixar"
 *
 * Auth-required (forum) — se o user não tiver comprado esse OrderItem,
 * o backend retorna 403/404 e a UI mostra mensagem.
 */
class TicketPage extends (flarum_common_components_Page__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "ticket", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "qrDataUrl", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "qrLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "copied", false);
    // Countdown da expiração do link assinado (default ~6 min). Quando
    // chega em 0, o link mostrado é inválido — auto-regenera.
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "secondsLeft", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "countdownTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "autoRefreshTimer", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    if (!(0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__.loginGuard)()) {
      this.loading = false;
      return;
    }
    this.load();
  }
  onremove() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.autoRefreshTimer) clearTimeout(this.autoRefreshTimer);
  }
  t(k, vars) {
    return flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.ticket.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    const id = m.route.param('id');
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/my/tickets/".concat(id));
      this.ticket = r.data;
      this.error = null;
      // Gera QR pro download_url
      await this.regenerateQR();
      this.startCountdown();
    } catch (e) {
      var _e$response$error, _e$response;
      this.error = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'load_error';
      this.ticket = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /**
   * Inicia countdown até `expires_at` do link assinado. Quando chega em
   * zero, automaticamente recarrega pra obter novo link/QR (visitante
   * nunca vê QR inválido).
   */
  startCountdown() {
    var _this$ticket;
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.autoRefreshTimer) clearTimeout(this.autoRefreshTimer);
    if (!((_this$ticket = this.ticket) != null && (_this$ticket = _this$ticket.asset) != null && _this$ticket.expires_at)) return;
    const tick = () => {
      var _this$ticket2;
      const exp = Number((_this$ticket2 = this.ticket) == null || (_this$ticket2 = _this$ticket2.asset) == null ? void 0 : _this$ticket2.expires_at) || 0;
      this.secondsLeft = Math.max(0, exp - Math.floor(Date.now() / 1000));
      m.redraw();
      if (this.secondsLeft <= 0) {
        clearInterval(this.countdownTimer);
        // Auto-refresh: pega novo link assinado em vez de ficar mostrando expirado.
        this.load();
      }
    };
    tick();
    this.countdownTimer = setInterval(tick, 1000);
  }
  formatCountdown() {
    const m_ = Math.floor(this.secondsLeft / 60);
    const s = this.secondsLeft % 60;
    return m_ + ':' + String(s).padStart(2, '0');
  }
  async regenerateQR() {
    var _this$ticket3;
    if (!((_this$ticket3 = this.ticket) != null && (_this$ticket3 = _this$ticket3.asset) != null && _this$ticket3.download_url)) return;
    this.qrLoading = true;
    try {
      this.qrDataUrl = await qrcode__WEBPACK_IMPORTED_MODULE_4__.toDataURL(this.ticket.asset.download_url, {
        width: 320,
        margin: 1,
        color: {
          dark: '#1a1b21',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'M'
      });
    } catch (e) {
      this.qrDataUrl = null;
    } finally {
      this.qrLoading = false;
      m.redraw();
    }
  }
  async copyLink() {
    var _this$ticket4;
    if (!((_this$ticket4 = this.ticket) != null && (_this$ticket4 = _this$ticket4.asset) != null && _this$ticket4.download_url)) return;
    try {
      await navigator.clipboard.writeText(this.ticket.asset.download_url);
      this.copied = true;
      m.redraw();
      setTimeout(() => {
        this.copied = false;
        m.redraw();
      }, 1600);
    } catch (e) {
      // Clipboard pode falhar por permissão (HTTP, iframe sandbox, etc).
      // Loga pra debug e mostra alerta dizendo pra cliente copiar manualmente.
      console.warn('[marketplace] clipboard copy failed:', e);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'warning'
      }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.ticket.copy_failed'));
    }
  }
  formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }
  view() {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return (0,_utils_loginGuard__WEBPACK_IMPORTED_MODULE_6__.renderLoginRequired)(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'));
    if (this.loading) {
      return m("div", {
        className: "MarketplacePage"
      }, m("div", {
        className: "container"
      }, m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
        variant: "detail"
      })));
    }
    if (this.error || !this.ticket) {
      return m("div", {
        className: "MarketplacePage"
      }, m("div", {
        className: "container"
      }, m("div", {
        className: "MpTicket-emptyAuth"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), m("p", null, this.error === 'asset_not_ready' ? this.t('asset_not_ready') || 'O ingresso ainda está sendo gerado. Tente em alguns segundos.' : this.error === 'permission_denied' ? this.t('not_yours') || 'Esse ingresso não é seu.' : this.t('error_generic') || 'Erro inesperado.'), m("a", {
        className: "MpBtn MpBtn--primary",
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/my/orders'
      }, m("i", {
        className: "fas fa-arrow-left"
      }), " ", this.t('back_to_orders') || 'Voltar pros pedidos'))));
    }
    const t = this.ticket;
    const claimedAt = t.asset.claimed_at ? new Date(t.asset.claimed_at) : null;
    return m("div", {
      className: "MarketplacePage MpTicket"
    }, m("div", {
      className: "container"
    }, m("div", {
      className: "MpTicket-card"
    }, m("div", {
      className: "MpTicket-header"
    }, m("a", {
      className: "MpTicket-backLink",
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/my/orders/' + t.order_id,
      onclick: e => {
        e.preventDefault();
        m.route.set('/my/orders/' + t.order_id);
      }
    }, m("i", {
      className: "fas fa-arrow-left"
    }), " ", this.t('back_to_order') || 'Voltar ao pedido', " #", t.order_id), m("h1", null, t.product_name), m("p", {
      className: "MpTicket-meta"
    }, m("span", null, m("i", {
      className: "fas fa-receipt"
    }), " ", t.order_ref), claimedAt && m("span", null, m("i", {
      className: "fas fa-calendar"
    }), " ", claimedAt.toLocaleString()))), m("div", {
      className: "MpTicket-body"
    }, m("div", {
      className: "MpTicket-qrCol"
    }, t.asset.expires_at && m("div", {
      className: 'MpTicket-expiry ' + (this.secondsLeft <= 60 ? 'is-soon' : '')
    }, m("i", {
      className: "fas fa-clock"
    }), m("div", null, m("strong", null, this.secondsLeft > 0 ? this.t('expires_in', {
      time: this.formatCountdown()
    }) || "Link v\xE1lido por ".concat(this.formatCountdown()) : this.t('expired') || 'Link expirado - regenerando…'), m("small", null, this.t('expiry_hint') || 'Por segurança, o link é regenerado periodicamente - sempre que você abrir esta página, gera um QR novo.')), m("button", {
      type: "button",
      className: "MpTicket-refreshBtn",
      title: this.t('refresh') || 'Gerar novo link',
      onclick: () => this.load()
    }, m("i", {
      className: "fas fa-sync-alt"
    }))), m("div", {
      className: "MpTicket-qrWrap"
    }, this.qrLoading ? m("div", {
      className: "MpTicket-qrLoading"
    }, m(_MpSkeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "detail"
    })) : this.qrDataUrl ? m('[', null, m("img", {
      src: this.qrDataUrl,
      alt: this.t('qr_alt'),
      className: "MpTicket-qrImg",
      loading: "lazy"
    }), m("small", {
      className: "MpTicket-qrHint"
    }, m("i", {
      className: "fas fa-qrcode"
    }), this.t('qr_hint') || 'Escaneie pra abrir o documento')) : m("div", {
      className: "MpTicket-qrFail"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("span", null, this.t('qr_fail') || 'Não foi possível gerar o QR')))), m("div", {
      className: "MpTicket-info"
    }, m("div", {
      className: "MpTicket-fileRow"
    }, m("i", {
      className: "fas fa-file"
    }), m("div", null, m("strong", null, t.asset.filename), m("small", null, this.formatSize(t.asset.file_size || 0)))), m("div", {
      className: "MpTicket-actions"
    }, m("a", {
      className: "MpBtn MpBtn--info MpBtn--block",
      href: t.asset.download_url,
      target: "_blank",
      rel: "noopener"
    }, m("i", {
      className: "fas fa-download"
    }), " ", this.t('download') || 'Baixar documento'), m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost MpBtn--block",
      onclick: () => this.copyLink()
    }, m("i", {
      className: this.copied ? 'fas fa-check' : 'fas fa-link'
    }), this.copied ? this.t('copied') || 'Link copiado' : this.t('copy_link') || 'Copiar link')), m("div", {
      className: "MpTicket-warning"
    }, m("i", {
      className: "fas fa-shield-alt"
    }), m("div", null, m("strong", null, this.t('warning_title') || 'Mantenha o link em segredo'), m("small", null, this.t('warning_hint') || 'Qualquer um com esse link consegue abrir o documento. Não compartilhe publicamente.'))))))));
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/TicketPage', TicketPage);

/***/ },

/***/ "./src/forum/components/WishlistButton.tsx"
/*!*************************************************!*\
  !*** ./src/forum/components/WishlistButton.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ WishlistButton)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _utils_wishlist__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../utils/wishlist */ "./src/forum/utils/wishlist.ts");



/**
 * Botão coração de wishlist. Alterna o produto na lista de desejos do comprador
 * (otimista, via wishlistStore). Só aparece para usuário logado.
 */
class WishlistButton extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_1___default()) {
  oninit(vnode) {
    super.oninit(vnode);
    if ((flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().session).user) _utils_wishlist__WEBPACK_IMPORTED_MODULE_2__.wishlistStore.ensureLoaded();
  }
  view() {
    var _this$attrs$className;
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().session).user) return null;
    const id = Number(this.attrs.productId);
    const active = _utils_wishlist__WEBPACK_IMPORTED_MODULE_2__.wishlistStore.has(id);
    const label = active ? flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.wishlist.remove') : flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.wishlist.add');
    return m("button", {
      type: "button",
      className: 'MpBtn MpWishlistBtn ' + (active ? 'is-active ' : '') + ((_this$attrs$className = this.attrs.className) != null ? _this$attrs$className : ''),
      title: label,
      "aria-pressed": active ? 'true' : 'false',
      onclick: () => this.toggle(id)
    }, m("i", {
      className: (active ? 'fas' : 'far') + ' fa-heart'
    }));
  }
  async toggle(id) {
    try {
      const nowIn = await _utils_wishlist__WEBPACK_IMPORTED_MODULE_2__.wishlistStore.toggle(id);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().alerts.show({
        type: 'success'
      }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.wishlist.' + (nowIn ? 'added' : 'removed')));
    } catch (_unused) {
      // wishlistStore.toggle já reverteu o estado otimista.
    }
  }
}
flarum.reg.add('ramon-marketplace', 'forum/components/WishlistButton', WishlistButton);

/***/ },

/***/ "./src/forum/embedScanner.ts"
/*!***********************************!*\
  !*** ./src/forum/embedScanner.ts ***!
  \***********************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   scanAndEmbed: () => (/* binding */ scanAndEmbed)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _components_MpProductEmbed__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./components/MpProductEmbed */ "./src/forum/components/MpProductEmbed.tsx");


/**
 * Cache em memória por URL — evita refetch a cada redraw do post.
 * Composer espera < 100 produtos por sessão; um Map simples basta.
 */
const cache = new Map();

/** Padrões de URL que valem a pena testar (evita fetch em qualquer link). */
const PATH_PATTERNS = [/^\/extension\/[a-z][a-z0-9_.-]*\/[a-z][a-z0-9_.-]*\/?$/i, /^\/item\/[a-z0-9-]+\/?$/i, /^\/product\/\d+\/?$/i];
function isProductUrl(url) {
  try {
    const u = new URL(url, location.href);
    if (u.host !== location.host) return false;
    return PATH_PATTERNS.some(re => re.test(u.pathname));
  } catch (_unused) {
    return false;
  }
}
async function fetchMeta(url) {
  if (cache.has(url)) return cache.get(url);
  const apiBase = flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute('apiUrl') || '/api';
  const endpoint = apiBase.replace(/\/$/, '') + '/marketplace/oembed?url=' + encodeURIComponent(url);
  try {
    const resp = await fetch(endpoint, {
      credentials: 'include'
    });
    if (!resp.ok) {
      cache.set(url, {
        found: false
      });
      return cache.get(url);
    }
    const data = await resp.json();
    cache.set(url, data);
    return data;
  } catch (_unused2) {
    cache.set(url, {
      found: false
    });
    return cache.get(url);
  }
}

/**
 * Escaneia um container DOM (post body), encontra links de produto do
 * marketplace e renderiza o card embed inline (logo após o link).
 *
 * Idempotente: não re-renderiza se já tem `data-mp-embedded` na âncora.
 * Não modifica o link original — apenas adiciona o card abaixo.
 */
async function scanAndEmbed(container) {
  if (!flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().forum.attribute('marketplace_embed_enabled')) return;
  const links = container.querySelectorAll('a[href]');
  for (const a of Array.from(links)) {
    var _parent$textContent, _a$textContent;
    if (a.dataset.mpEmbedded) continue;
    const href = a.getAttribute('href');
    if (!href || !isProductUrl(href)) continue;
    a.dataset.mpEmbedded = 'pending';
    const meta = await fetchMeta(href);
    if (!(meta != null && meta.found)) {
      a.dataset.mpEmbedded = 'no';
      continue;
    }

    // Só uma embed por link (evita duplicar em redraws). Insere DEPOIS
    // do link original — não substitui, mantém o texto clicável também.
    const wrapper = document.createElement('div');
    wrapper.className = 'MpEmbed-wrap';
    a.dataset.mpEmbedded = 'yes';

    // Mounta o componente Mithril dentro do wrapper
    m.mount(wrapper, {
      view: () => m(_components_MpProductEmbed__WEBPACK_IMPORTED_MODULE_1__["default"], {
        meta
      })
    });

    // Insere logo após o link (parágrafo atual). Se o link estiver
    // sozinho no parágrafo, podemos esconder o link pra evitar duplicar
    // texto (igual Discord/Slack).
    const parent = a.parentElement;
    if (parent && parent.children.length === 1 && ((_parent$textContent = parent.textContent) == null ? void 0 : _parent$textContent.trim()) === ((_a$textContent = a.textContent) == null ? void 0 : _a$textContent.trim())) {
      a.style.display = 'none';
      parent.appendChild(wrapper);
    } else {
      a.insertAdjacentElement('afterend', wrapper);
    }
  }
}

/***/ },

/***/ "./src/forum/index.tsx"
/*!*****************************!*\
  !*** ./src/forum/index.tsx ***!
  \*****************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/extend */ "flarum/common/extend");
/* harmony import */ var flarum_common_extend__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_forum_components_HeaderSecondary__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/forum/components/HeaderSecondary */ "flarum/forum/components/HeaderSecondary");
/* harmony import */ var flarum_forum_components_HeaderSecondary__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_HeaderSecondary__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_forum_components_SessionDropdown__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/forum/components/SessionDropdown */ "flarum/forum/components/SessionDropdown");
/* harmony import */ var flarum_forum_components_SessionDropdown__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_SessionDropdown__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/forum/components/IndexSidebar */ "flarum/forum/components/IndexSidebar");
/* harmony import */ var flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var flarum_forum_components_CommentPost__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! flarum/forum/components/CommentPost */ "flarum/forum/components/CommentPost");
/* harmony import */ var flarum_forum_components_CommentPost__WEBPACK_IMPORTED_MODULE_6___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_CommentPost__WEBPACK_IMPORTED_MODULE_6__);
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_7___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_7__);
/* harmony import */ var _components_MpHoverNavItem__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./components/MpHoverNavItem */ "./src/forum/components/MpHoverNavItem.tsx");
/* harmony import */ var _components_CartDropdown__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ./components/CartDropdown */ "./src/forum/components/CartDropdown.tsx");
/* harmony import */ var _embedScanner__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ./embedScanner */ "./src/forum/embedScanner.ts");
/* harmony import */ var _components_ShopPage__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ./components/ShopPage */ "./src/forum/components/ShopPage.tsx");
/* harmony import */ var _components_ProductPage__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./components/ProductPage */ "./src/forum/components/ProductPage.tsx");
/* harmony import */ var _components_CartPage__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ./components/CartPage */ "./src/forum/components/CartPage.tsx");
/* harmony import */ var _components_CheckoutPage__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! ./components/CheckoutPage */ "./src/forum/components/CheckoutPage.tsx");
/* harmony import */ var _components_CheckoutSuccessPage__WEBPACK_IMPORTED_MODULE_15__ = __webpack_require__(/*! ./components/CheckoutSuccessPage */ "./src/forum/components/CheckoutSuccessPage.tsx");
/* harmony import */ var _components_MyOrdersPage__WEBPACK_IMPORTED_MODULE_16__ = __webpack_require__(/*! ./components/MyOrdersPage */ "./src/forum/components/MyOrdersPage.tsx");
/* harmony import */ var _components_BundlePage__WEBPACK_IMPORTED_MODULE_17__ = __webpack_require__(/*! ./components/BundlePage */ "./src/forum/components/BundlePage.tsx");
/* harmony import */ var _components_OrderDetailPage__WEBPACK_IMPORTED_MODULE_18__ = __webpack_require__(/*! ./components/OrderDetailPage */ "./src/forum/components/OrderDetailPage.tsx");
/* harmony import */ var _components_DownloadsPage__WEBPACK_IMPORTED_MODULE_19__ = __webpack_require__(/*! ./components/DownloadsPage */ "./src/forum/components/DownloadsPage.tsx");
/* harmony import */ var _components_MyCoursesPage__WEBPACK_IMPORTED_MODULE_20__ = __webpack_require__(/*! ./components/MyCoursesPage */ "./src/forum/components/MyCoursesPage.tsx");
/* harmony import */ var _components_CoursePlayerPage__WEBPACK_IMPORTED_MODULE_21__ = __webpack_require__(/*! ./components/CoursePlayerPage */ "./src/forum/components/CoursePlayerPage.tsx");
/* harmony import */ var _components_CoursesStorePage__WEBPACK_IMPORTED_MODULE_22__ = __webpack_require__(/*! ./components/CoursesStorePage */ "./src/forum/components/CoursesStorePage.tsx");
/* harmony import */ var _components_MyProductsPage__WEBPACK_IMPORTED_MODULE_23__ = __webpack_require__(/*! ./components/MyProductsPage */ "./src/forum/components/MyProductsPage.tsx");
/* harmony import */ var _components_MyCouponsPage__WEBPACK_IMPORTED_MODULE_24__ = __webpack_require__(/*! ./components/MyCouponsPage */ "./src/forum/components/MyCouponsPage.tsx");
/* harmony import */ var _components_MyMessagesPage__WEBPACK_IMPORTED_MODULE_25__ = __webpack_require__(/*! ./components/MyMessagesPage */ "./src/forum/components/MyMessagesPage.tsx");
/* harmony import */ var _components_ConversationPage__WEBPACK_IMPORTED_MODULE_26__ = __webpack_require__(/*! ./components/ConversationPage */ "./src/forum/components/ConversationPage.tsx");
/* harmony import */ var _components_GiftCardsPage__WEBPACK_IMPORTED_MODULE_27__ = __webpack_require__(/*! ./components/GiftCardsPage */ "./src/forum/components/GiftCardsPage.tsx");
/* harmony import */ var _components_MarketplaceMessageNotification__WEBPACK_IMPORTED_MODULE_28__ = __webpack_require__(/*! ./components/MarketplaceMessageNotification */ "./src/forum/components/MarketplaceMessageNotification.tsx");
/* harmony import */ var _components_ProductBumpedPost__WEBPACK_IMPORTED_MODULE_29__ = __webpack_require__(/*! ./components/ProductBumpedPost */ "./src/forum/components/ProductBumpedPost.tsx");
/* harmony import */ var _components_ProductRemovedNotification__WEBPACK_IMPORTED_MODULE_30__ = __webpack_require__(/*! ./components/ProductRemovedNotification */ "./src/forum/components/ProductRemovedNotification.tsx");
/* harmony import */ var _sellerProfileIntegration__WEBPACK_IMPORTED_MODULE_31__ = __webpack_require__(/*! ./sellerProfileIntegration */ "./src/forum/sellerProfileIntegration.tsx");
/* harmony import */ var _reviewsProfileIntegration__WEBPACK_IMPORTED_MODULE_32__ = __webpack_require__(/*! ./reviewsProfileIntegration */ "./src/forum/reviewsProfileIntegration.tsx");
/* harmony import */ var _components_SellerApprovedNotification__WEBPACK_IMPORTED_MODULE_33__ = __webpack_require__(/*! ./components/SellerApprovedNotification */ "./src/forum/components/SellerApprovedNotification.tsx");
/* harmony import */ var _components_SellerVerifiedNotification__WEBPACK_IMPORTED_MODULE_34__ = __webpack_require__(/*! ./components/SellerVerifiedNotification */ "./src/forum/components/SellerVerifiedNotification.tsx");
/* harmony import */ var _components_SellerReviewApprovedNotification__WEBPACK_IMPORTED_MODULE_35__ = __webpack_require__(/*! ./components/SellerReviewApprovedNotification */ "./src/forum/components/SellerReviewApprovedNotification.tsx");
/* harmony import */ var _components_PlanActivatedNotification__WEBPACK_IMPORTED_MODULE_36__ = __webpack_require__(/*! ./components/PlanActivatedNotification */ "./src/forum/components/PlanActivatedNotification.tsx");
/* harmony import */ var _components_PlanCancelledNotification__WEBPACK_IMPORTED_MODULE_37__ = __webpack_require__(/*! ./components/PlanCancelledNotification */ "./src/forum/components/PlanCancelledNotification.tsx");
/* harmony import */ var _components_PlanExpiringNotification__WEBPACK_IMPORTED_MODULE_38__ = __webpack_require__(/*! ./components/PlanExpiringNotification */ "./src/forum/components/PlanExpiringNotification.tsx");
/* harmony import */ var _components_PlanSubscribedAdminNotification__WEBPACK_IMPORTED_MODULE_39__ = __webpack_require__(/*! ./components/PlanSubscribedAdminNotification */ "./src/forum/components/PlanSubscribedAdminNotification.tsx");
/* harmony import */ var _components_ProductVersionNotification__WEBPACK_IMPORTED_MODULE_40__ = __webpack_require__(/*! ./components/ProductVersionNotification */ "./src/forum/components/ProductVersionNotification.tsx");
/* harmony import */ var _components_PriceDropNotification__WEBPACK_IMPORTED_MODULE_41__ = __webpack_require__(/*! ./components/PriceDropNotification */ "./src/forum/components/PriceDropNotification.tsx");
/* harmony import */ var _components_AbandonedCartNotification__WEBPACK_IMPORTED_MODULE_42__ = __webpack_require__(/*! ./components/AbandonedCartNotification */ "./src/forum/components/AbandonedCartNotification.tsx");
/* harmony import */ var _components_MyWishlistPage__WEBPACK_IMPORTED_MODULE_43__ = __webpack_require__(/*! ./components/MyWishlistPage */ "./src/forum/components/MyWishlistPage.tsx");
/* harmony import */ var _components_CollectionsPage__WEBPACK_IMPORTED_MODULE_44__ = __webpack_require__(/*! ./components/CollectionsPage */ "./src/forum/components/CollectionsPage.tsx");
/* harmony import */ var _components_CollectionPage__WEBPACK_IMPORTED_MODULE_45__ = __webpack_require__(/*! ./components/CollectionPage */ "./src/forum/components/CollectionPage.tsx");
/* harmony import */ var _components_TicketPage__WEBPACK_IMPORTED_MODULE_46__ = __webpack_require__(/*! ./components/TicketPage */ "./src/forum/components/TicketPage.tsx");
/* harmony import */ var _components_PackagesPage__WEBPACK_IMPORTED_MODULE_47__ = __webpack_require__(/*! ./components/PackagesPage */ "./src/forum/components/PackagesPage.tsx");
/* harmony import */ var _components_MySubscriptionsPage__WEBPACK_IMPORTED_MODULE_48__ = __webpack_require__(/*! ./components/MySubscriptionsPage */ "./src/forum/components/MySubscriptionsPage.tsx");
/* harmony import */ var _components_MyMarketplacePage__WEBPACK_IMPORTED_MODULE_49__ = __webpack_require__(/*! ./components/MyMarketplacePage */ "./src/forum/components/MyMarketplacePage.tsx");
/* harmony import */ var _components_MyStorePage__WEBPACK_IMPORTED_MODULE_50__ = __webpack_require__(/*! ./components/MyStorePage */ "./src/forum/components/MyStorePage.tsx");
/* harmony import */ var _components_MyRefundRequestsPage__WEBPACK_IMPORTED_MODULE_51__ = __webpack_require__(/*! ./components/MyRefundRequestsPage */ "./src/forum/components/MyRefundRequestsPage.tsx");
/* harmony import */ var _components_PlansPage__WEBPACK_IMPORTED_MODULE_52__ = __webpack_require__(/*! ./components/PlansPage */ "./src/forum/components/PlansPage.tsx");
/* harmony import */ var _components_InviteClaimPage__WEBPACK_IMPORTED_MODULE_53__ = __webpack_require__(/*! ./components/InviteClaimPage */ "./src/forum/components/InviteClaimPage.tsx");
/* harmony import */ var _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_54__ = __webpack_require__(/*! ../common/utils/cartStore */ "./src/common/utils/cartStore.ts");
/* harmony import */ var _common_utils_cartPulse__WEBPACK_IMPORTED_MODULE_55__ = __webpack_require__(/*! ../common/utils/cartPulse */ "./src/common/utils/cartPulse.ts");

























































/**
 * Safety net global escopado ao marketplace. Só reage a rejections cujo XHR
 * tenha URL `/api/marketplace/*` — sem o filtro, qualquer falha de outra
 * extensão chega aqui e aparece como alert nosso.
 */
if (typeof window !== 'undefined' && !window.__mpUnhandledHooked) {
  window.__mpUnhandledHooked = true;
  window.addEventListener('unhandledrejection', event => {
    var _ref, _reason$options$url, _reason$options, _reason$xhr, _reason$status, _reason$response, _app$alerts;
    const reason = event.reason;
    const url = (_ref = (_reason$options$url = reason == null || (_reason$options = reason.options) == null ? void 0 : _reason$options.url) != null ? _reason$options$url : reason == null || (_reason$xhr = reason.xhr) == null ? void 0 : _reason$xhr.responseURL) != null ? _ref : '';
    if (!url || url.indexOf('/api/marketplace/') === -1) return;
    const status = (_reason$status = reason == null ? void 0 : reason.status) != null ? _reason$status : 0;
    console.error('[marketplace unhandledrejection]', {
      status,
      error: reason == null || (_reason$response = reason.response) == null ? void 0 : _reason$response.error,
      url,
      raw: reason
    });
    if ((flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default()) != null && (_app$alerts = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts)) != null && _app$alerts.show && (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default()) != null && (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator)) {
      var _reason$response2;
      const code = (reason == null || (_reason$response2 = reason.response) == null ? void 0 : _reason$response2.error) || 'unhandled_promise';
      const msg = flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.lib.errors.' + code);
      flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error',
        dismissible: true
      }, msg || 'Algo deu errado. Tente novamente.');
    }
  });
}
flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().initializers.add('ramon-marketplace', () => {
  var _resources, _app$data, _forumResource$attrib, _forumResource$attrib2, _app$forum;
  /**
   * Shop path dinâmico do admin (`Settings → URL da loja`).
   *
   * Boot order do Flarum 2.x — Application.boot():
   *   1. initialize()          ← initializers rodam AQUI
   *   2. store.pushPayload(…)
   *   3. this.forum = store.getById('forums','1')  ← app.forum nasce aqui
   *   4. mount()
   *
   * Conclusão: dentro deste initializer, `app.forum` é undefined. Ler
   * `app.forum.attribute(...)` lançaria TypeError, o try/catch engoliria,
   * e a rota cairia no fallback `/shop`. Era isso que mantinha a rota
   * "antiga" mesmo após salvar.
   *
   * Mesma fonte de dados, uma camada abaixo do model: `app.data.resources`
   * já está populado por `app.load(payload)` antes de boot(). O recurso
   * `forums` carrega os atributos serializeToForum.
   */
  let shopPath = '/shop';
  const forumResource = ((_resources = (_app$data = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().data)) == null ? void 0 : _app$data.resources) != null ? _resources : []).find(r => (r == null ? void 0 : r.type) === 'forums');
  const raw = forumResource == null || (_forumResource$attrib = forumResource.attributes) == null ? void 0 : _forumResource$attrib.marketplace_shop_path;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed !== '' && trimmed !== '/') {
      shopPath = trimmed.startsWith('/') ? trimmed : '/' + trimmed;
    }
  }

  // Kill-switch do multivendedor: lido aqui (app.forum ainda não existe no
  // initializer; app.data.resources sim) para nem registrar as rotas/aba de
  // vendedor quando o admin desliga a feature. A API responde 404 em paralelo
  // (SellersGateMiddleware), e a loja não lista produtos de vendedor.
  const sellersEnabled = !!(forumResource != null && (_forumResource$attrib2 = forumResource.attributes) != null && _forumResource$attrib2.marketplace_sellers_enabled);

  /*
   * Rotas canônicas + aliases legacy. Quando o admin troca o shop_path
   * (ex.: `/marketplace` → `/loja`), os PHP routes registram também `/shop`
   * como alias pra preservar bookmarks; o JS faz o mesmo mapping aqui.
   */
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.shop'] = {
    path: shopPath,
    component: _components_ShopPage__WEBPACK_IMPORTED_MODULE_11__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.shop.category'] = {
    path: shopPath + '/category/:slug',
    component: _components_ShopPage__WEBPACK_IMPORTED_MODULE_11__["default"]
  };
  if (shopPath !== '/shop') {
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.shop.legacy'] = {
      path: '/shop',
      component: _components_ShopPage__WEBPACK_IMPORTED_MODULE_11__["default"]
    };
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.shop.legacy.category'] = {
      path: '/shop/category/:slug',
      component: _components_ShopPage__WEBPACK_IMPORTED_MODULE_11__["default"]
    };
  }
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.extension'] = {
    path: '/extension/:vendor/:name',
    component: _components_ProductPage__WEBPACK_IMPORTED_MODULE_12__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.item'] = {
    path: '/item/:slug',
    component: _components_ProductPage__WEBPACK_IMPORTED_MODULE_12__["default"]
  };
  // Legacy — redireciona para URL canônica (/extension ou /item)
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.product'] = {
    path: '/product/:id',
    component: _components_ProductPage__WEBPACK_IMPORTED_MODULE_12__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.cart'] = {
    path: '/cart',
    component: _components_CartPage__WEBPACK_IMPORTED_MODULE_13__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.checkout'] = {
    path: '/checkout',
    component: _components_CheckoutPage__WEBPACK_IMPORTED_MODULE_14__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.checkout.success'] = {
    path: '/checkout/success/:id',
    component: _components_CheckoutSuccessPage__WEBPACK_IMPORTED_MODULE_15__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.orders'] = {
    path: '/my/orders',
    component: _components_MyOrdersPage__WEBPACK_IMPORTED_MODULE_16__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.order.detail'] = {
    path: '/my/orders/:id',
    component: _components_OrderDetailPage__WEBPACK_IMPORTED_MODULE_18__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.downloads'] = {
    path: '/my/downloads',
    component: _components_DownloadsPage__WEBPACK_IMPORTED_MODULE_19__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.courses_store'] = {
    path: '/courses',
    component: _components_CoursesStorePage__WEBPACK_IMPORTED_MODULE_22__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.my_courses'] = {
    path: '/my/courses',
    component: _components_MyCoursesPage__WEBPACK_IMPORTED_MODULE_20__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.course'] = {
    path: '/my/courses/:id',
    component: _components_CoursePlayerPage__WEBPACK_IMPORTED_MODULE_21__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.ticket'] = {
    path: '/my/ticket/:id',
    component: _components_TicketPage__WEBPACK_IMPORTED_MODULE_46__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.packages'] = {
    path: '/my/packages',
    component: _components_PackagesPage__WEBPACK_IMPORTED_MODULE_47__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.subscriptions'] = {
    path: '/my/subscriptions',
    component: _components_MySubscriptionsPage__WEBPACK_IMPORTED_MODULE_48__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.wishlist'] = {
    path: '/my/wishlist',
    component: _components_MyWishlistPage__WEBPACK_IMPORTED_MODULE_43__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.collections'] = {
    path: '/collections',
    component: _components_CollectionsPage__WEBPACK_IMPORTED_MODULE_44__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.collection'] = {
    path: '/collection/:slug',
    component: _components_CollectionPage__WEBPACK_IMPORTED_MODULE_45__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.gift_cards'] = {
    path: '/gift-cards',
    component: _components_GiftCardsPage__WEBPACK_IMPORTED_MODULE_27__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.messages'] = {
    path: '/my/messages',
    component: _components_MyMessagesPage__WEBPACK_IMPORTED_MODULE_25__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.conversation'] = {
    path: '/my/messages/:id',
    component: _components_ConversationPage__WEBPACK_IMPORTED_MODULE_26__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.account'] = {
    path: '/my/marketplace',
    component: _components_MyMarketplacePage__WEBPACK_IMPORTED_MODULE_49__["default"]
  };
  if (sellersEnabled) {
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.store'] = {
      path: '/my/store',
      component: _components_MyStorePage__WEBPACK_IMPORTED_MODULE_50__["default"]
    };
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.my_products'] = {
      path: '/my/products',
      component: _components_MyProductsPage__WEBPACK_IMPORTED_MODULE_23__["default"]
    };
    (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.my_coupons'] = {
      path: '/my/coupons',
      component: _components_MyCouponsPage__WEBPACK_IMPORTED_MODULE_24__["default"]
    };
  }
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.refund_requests'] = {
    path: '/my/refund-requests',
    component: _components_MyRefundRequestsPage__WEBPACK_IMPORTED_MODULE_51__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.bundle'] = {
    path: '/bundle/:slug',
    component: _components_BundlePage__WEBPACK_IMPORTED_MODULE_17__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.plans'] = {
    path: '/plans',
    component: _components_PlansPage__WEBPACK_IMPORTED_MODULE_52__["default"]
  };
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().routes)['marketplace.invite'] = {
    path: '/invite/marketplace/:token',
    component: _components_InviteClaimPage__WEBPACK_IMPORTED_MODULE_53__["default"]
  };

  // Seção "Vendedor" (vitrine + avaliações) embutida no perfil do usuário.
  // Só registra a rota/aba quando o multivendedor está ligado.
  if (sellersEnabled) {
    (0,_sellerProfileIntegration__WEBPACK_IMPORTED_MODULE_31__["default"])();
  }

  // Aba "Reviews" no perfil (avaliacoes escritas pelo usuario). Independente do
  // multivendedor; a aba se auto-oculta quando o usuario nao tem avaliacoes.
  (0,_reviewsProfileIntegration__WEBPACK_IMPORTED_MODULE_32__["default"])();

  // Notificacoes in-app (alert). flarum/realtime as transmite automaticamente
  // pelo NotificationSyncer, sem precisar de Extend\Realtime.
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).sellerApproved = _components_SellerApprovedNotification__WEBPACK_IMPORTED_MODULE_33__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).sellerVerified = _components_SellerVerifiedNotification__WEBPACK_IMPORTED_MODULE_34__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).sellerReviewApproved = _components_SellerReviewApprovedNotification__WEBPACK_IMPORTED_MODULE_35__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).planActivated = _components_PlanActivatedNotification__WEBPACK_IMPORTED_MODULE_36__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).planCancelled = _components_PlanCancelledNotification__WEBPACK_IMPORTED_MODULE_37__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).planExpiring = _components_PlanExpiringNotification__WEBPACK_IMPORTED_MODULE_38__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).planSubscribedAdmin = _components_PlanSubscribedAdminNotification__WEBPACK_IMPORTED_MODULE_39__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).productVersion = _components_ProductVersionNotification__WEBPACK_IMPORTED_MODULE_40__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).priceDrop = _components_PriceDropNotification__WEBPACK_IMPORTED_MODULE_41__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).abandonedCart = _components_AbandonedCartNotification__WEBPACK_IMPORTED_MODULE_42__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).marketplaceMessage = _components_MarketplaceMessageNotification__WEBPACK_IMPORTED_MODULE_28__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().notificationComponents).marketplaceProductRemoved = _components_ProductRemovedNotification__WEBPACK_IMPORTED_MODULE_30__["default"];
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().postComponents).marketplaceProductBumped = _components_ProductBumpedPost__WEBPACK_IMPORTED_MODULE_29__["default"];
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)('flarum/forum/components/NotificationGrid', 'notificationTypes', function (items) {
    var _app$session$user;
    // "Alguém assina um plano (equipe)" é um aviso de bastidores que o backend
    // (PlanAccessService::notifyStaff) só envia a admins + o vendedor dono do
    // plano. marketplaceCanSell == hasPermission('marketplace.sell'), que é true
    // pra todo admin (admins têm toda permissão) e pros vendedores — exatamente
    // a "equipe". Buyer comum nunca recebe, então a preferência fica oculta.
    const canSeeStaffPlanNotice = !!((_app$session$user = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) != null && _app$session$user.attribute('marketplaceCanSell'));

    // "Minha loja é aprovada" só faz sentido com o multivendedor ligado
    // (mesmo kill-switch que gateia rotas/aba de vendedor acima).
    if (sellersEnabled) {
      var _app$session$user2;
      items.add('sellerApproved', {
        name: 'sellerApproved',
        icon: 'fas fa-store',
        label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_sellerApproved_label')
      });

      // "Minha loja é verificada" (selo): só interessa a quem pode vender, então
      // a preferência fica oculta pra comprador comum — coerente com o backend,
      // que só notifica donos com a permissão marketplace.sell.
      if ((_app$session$user2 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) != null && _app$session$user2.attribute('marketplaceCanSell')) {
        items.add('sellerVerified', {
          name: 'sellerVerified',
          icon: 'fas fa-circle-check',
          label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_sellerVerified_label')
        });
      }
    }
    items.add('sellerReviewApproved', {
      name: 'sellerReviewApproved',
      icon: 'fas fa-star',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_sellerReviewApproved_label')
    });
    items.add('planActivated', {
      name: 'planActivated',
      icon: 'fas fa-circle-check',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_planActivated_label')
    });
    items.add('planCancelled', {
      name: 'planCancelled',
      icon: 'fas fa-circle-xmark',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_planCancelled_label')
    });
    items.add('planExpiring', {
      name: 'planExpiring',
      icon: 'fas fa-clock',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_planExpiring_label')
    });
    if (canSeeStaffPlanNotice) {
      items.add('planSubscribedAdmin', {
        name: 'planSubscribedAdmin',
        icon: 'fas fa-user-plus',
        label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_planSubscribedAdmin_label')
      });
    }
    items.add('productVersion', {
      name: 'productVersion',
      icon: 'fas fa-arrow-up-right-dots',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_productVersion_label')
    });
    items.add('priceDrop', {
      name: 'priceDrop',
      icon: 'fas fa-tags',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_priceDrop_label')
    });
    items.add('abandonedCart', {
      name: 'abandonedCart',
      icon: 'fas fa-cart-arrow-down',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_abandonedCart_label')
    });
    items.add('marketplaceMessage', {
      name: 'marketplaceMessage',
      icon: 'fas fa-comments',
      label: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.notify_marketplaceMessage_label')
    });
  });

  // ── Helpers: construção dos items do marketplace ────────────────────
  // Filosofia: poluir ao mínimo a nav principal. "Loja" é link direto
  // sempre visível; "Minha conta" agrupa todos os meus-* via hover menu
  // (visualmente idêntico a um LinkButton). O hub unificado vive em
  // /my/marketplace — é o destino do clique no "Minha conta".
  const t = k => flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.nav.' + k);

  // Visibilidade por item do menu — o admin liga/desliga cada entrada em
  // Settings → Navegação (serializada em `marketplace_nav_disabled`). Um item
  // só aparece se NÃO estiver na lista de desativados E (quando aplicável) sua
  // feature estiver ligada.
  const navDisabled = new Set(((_app$forum = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) == null ? void 0 : _app$forum.attribute('marketplace_nav_disabled')) || []);
  const navOn = key => !navDisabled.has(key);

  // Shop é o único pill visível no nav; para usuários logados ele se
  // transforma em um MpHoverNavItem com submenu (Dashboard, Carrinho,
  // Pedidos, Downloads, Pacotes, Assinaturas). Guest vê só o link puro.
  const shopNavItem = () => {
    var _app$forum2, _app$forum3, _app$forum4, _app$forum5, _app$forum6, _app$forum7, _app$forum8, _app$forum9, _app$forum0;
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) {
      return m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_7___default()), {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
        icon: "fas fa-store"
      }, t('shop'));
    }
    return m(_components_MpHoverNavItem__WEBPACK_IMPORTED_MODULE_8__["default"], {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
      icon: "fas fa-store",
      label: t('shop'),
      subItems: [
      // Marketplace (hub) sempre primeiro — atalho rápido para a
      // página resumo do usuário (/my/marketplace).
      ...(navOn('marketplace') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.account'),
        icon: 'fas fa-th-large',
        label: t('dashboard') || 'Marketplace'
      }] : []), ...(navOn('shop') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.shop'),
        icon: 'fas fa-store',
        label: t('shop')
      }] : []), ...(((_app$forum2 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) == null ? void 0 : _app$forum2.attribute('marketplace_collections_enabled')) !== false && navOn('collections') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.collections'),
        icon: 'fas fa-layer-group',
        label: t('collections')
      }] : []), ...((_app$forum3 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum3.attribute('marketplace_plans_enabled') && navOn('plans') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.plans'),
        icon: 'fas fa-layer-group',
        label: t('plans') || 'Planos'
      }] : []), ...(navOn('cart') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.cart'),
        icon: 'fas fa-shopping-cart',
        label: t('cart') || 'Carrinho',
        onclick: (0,_common_utils_cartPulse__WEBPACK_IMPORTED_MODULE_55__.cartPulse)().onclick
      }] : []), ...(navOn('orders') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.orders'),
        icon: 'fas fa-receipt',
        label: t('my_orders')
      }] : []), ...(navOn('downloads') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.downloads'),
        icon: 'fas fa-download',
        label: t('my_downloads')
      }] : []), {
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.wishlist'),
        icon: 'fas fa-heart',
        label: t('my_wishlist')
      }, ...((_app$forum4 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum4.attribute('marketplace_sellers_enabled') && navOn('messages') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.messages'),
        icon: 'fas fa-comments',
        label: t('messages')
      }] : []), ...(navOn('gift_cards') && ((_app$forum5 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) == null ? void 0 : _app$forum5.attribute('marketplace_giftcards_enabled')) !== false ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.gift_cards'),
        icon: 'fas fa-gift',
        label: t('gift_cards')
      }] : []), ...((_app$forum6 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum6.attribute('marketplace_course_enabled') && navOn('courses_store') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.courses_store'),
        icon: 'fas fa-graduation-cap',
        label: t('courses_store') || 'Cursos'
      }] : []), ...((_app$forum7 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum7.attribute('marketplace_course_enabled') && navOn('my_courses') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.my_courses'),
        icon: 'fas fa-play-circle',
        label: t('my_courses') || 'Meus cursos'
      }] : []), ...((_app$forum8 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum8.attribute('marketplace_sellers_enabled') && navOn('store') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.store'),
        icon: 'fas fa-store-alt',
        label: t('my_store') || 'Minhas vendas'
      }] : []), ...((_app$forum9 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum9.attribute('marketplace_composer_enabled') && navOn('packages') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.packages'),
        icon: 'fab fa-php',
        label: t('my_packages')
      }] : []), ...(navOn('subscriptions') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.subscriptions'),
        icon: 'fas fa-sync-alt',
        label: t('my_subscriptions')
      }] : []), ...((_app$forum0 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum0.attribute('marketplace_refund_requests_enabled') && navOn('refunds') ? [{
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.refund_requests'),
        icon: 'fas fa-undo-alt',
        label: t('my_refund_requests') || 'Reembolsos'
      }] : [])]
    });
  };

  // IndexSidebar:
  //   - desktop: pill "Loja" (MpHoverNavItem com submenu hover)
  //   - mobile : UM ÚNICO LinkButton "Marketplace" → /my/marketplace.
  //     Esse é o único atalho que aparece na lista do SelectDropdown
  //     mobile. O label dinâmico do botão Dropdown-toggle (Pedidos,
  //     Carrinho, etc.) é resolvido via override de `defaultLabel`
  //     mais abaixo, sem precisar registrar item por rota.
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)((flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_5___default().prototype), 'navItems', function (items) {
    items.add('marketplace-shop', shopNavItem(), 75);
    if ((flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user && navOn('marketplace')) {
      items.add('marketplace-dashboard-mobile', m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_7___default()), {
        className: "MpNav-mobileItem",
        href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.account'),
        icon: "fas fa-th-large"
      }, t('dashboard') || 'Marketplace'), 74);
    }
  });

  // SessionDropdown (menu do avatar): UM ÚNICO link "Dashboard" pro hub
  // marketplace. O usuário viu sumir e pediu pra restaurar — sem isso,
  // ele não consegue chegar à área dele a partir do dropdown do avatar.
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)((flarum_forum_components_SessionDropdown__WEBPACK_IMPORTED_MODULE_4___default().prototype), 'items', function (items) {
    if (!(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user || !navOn('marketplace')) return;
    items.add('marketplace-account', m((flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_7___default()), {
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.account'),
      icon: "fas fa-th-large"
    }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.nav.dashboard') || 'Dashboard'), 85);
  });

  // HeaderSecondary: carrinho ao lado das notificações (icon-only, badge).
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)((flarum_forum_components_HeaderSecondary__WEBPACK_IMPORTED_MODULE_3___default().prototype), 'items', function (items) {
    items.add('marketplace-cart', m(_components_CartDropdown__WEBPACK_IMPORTED_MODULE_9__["default"], null), 15);
  });

  // Página de Conta (engrenagem → Configurações): pill "Minha Loja" espelhando
  // exatamente como a extensão verified expõe o status — um pill colorido pelo
  // estado de aprovação (pendente/ativa/suspensa) que leva à área da loja, ou
  // o botão "Abrir minha loja" quando o membro pode vender mas ainda não abriu.
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)('flarum/forum/components/SettingsPage', 'accountItems', function (items) {
    var _app$forum1;
    const user = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user;
    if (!user) return;
    if (!((_app$forum1 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) != null && _app$forum1.attribute('marketplace_sellers_enabled'))) return;
    const status = user.attribute('marketplaceStoreStatus') || null;
    const canSell = !!user.attribute('marketplaceCanSell');
    const ts = k => flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.forum.settings.' + k);
    const go = () => m.route.set(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().route('marketplace.store'));
    if (status) {
      const icon = status === 'active' ? 'fas fa-store' : status === 'pending' ? 'fas fa-hourglass-half' : 'fas fa-ban';
      items.add('marketplace-store', m("button", {
        type: "button",
        className: 'Button MpStoreSettings-pill MpStoreSettings-pill--' + status,
        onclick: go
      }, m("i", {
        className: 'Button-icon ' + icon
      }), m("span", {
        className: "Button-label"
      }, ts('store_' + status))), 81);
      return;
    }
    if (canSell) {
      items.add('marketplace-store', m("button", {
        type: "button",
        className: "Button MpStoreSettings-pill",
        onclick: go
      }, m("i", {
        className: "Button-icon fas fa-store"
      }), m("span", {
        className: "Button-label"
      }, ts('store_open'))), 81);
    }
  });

  // Media embed: escaneia o body de cada post e injeta cards de produto
  // pra qualquer URL do shop colada (igual Discord/Slack faz com YouTube).
  // Hookamos `oncreate` (primeira render) e `onupdate` (após edits/redraws).
  // Idempotente: scanAndEmbed marca <a data-mp-embedded> e não repete.
  // Embed scan é best-effort: se falhar (post deletado, network glitch),
  // não quebramos a renderização do post — só logamos pra debug.
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)((flarum_forum_components_CommentPost__WEBPACK_IMPORTED_MODULE_6___default().prototype), 'oncreate', function (_vnode) {
    if (this.element) (0,_embedScanner__WEBPACK_IMPORTED_MODULE_10__.scanAndEmbed)(this.element).catch(e => console.warn('[marketplace embed scan]', e));
  });
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)((flarum_forum_components_CommentPost__WEBPACK_IMPORTED_MODULE_6___default().prototype), 'onupdate', function (_vnode) {
    if (this.element) (0,_embedScanner__WEBPACK_IMPORTED_MODULE_10__.scanAndEmbed)(this.element).catch(e => console.warn('[marketplace embed scan]', e));
  });

  // Cart load no boot é best-effort — falha aqui só significa contador
  // do dropdown errado, e o usuário pode forçar refresh ao abrir o cart.
  // Defer para o próximo microtask: `app.session` e `app.forum` só são
  // populados DEPOIS que `initialize()` (e portanto este initializer)
  // retorna em `Application.boot()`. Chamar `app.request()` aqui dispara
  // o config extender de CSRF que lê `this.session.csrfToken` em sessão
  // ainda undefined → TypeError. O microtask roda após `boot()` terminar.
  Promise.resolve().then(() => _common_utils_cartStore__WEBPACK_IMPORTED_MODULE_54__.cartStore.load()).catch(e => console.warn('[marketplace cart boot]', e));
});

// ─── Initializer com prioridade BAIXA (-300) ──────────────────────────
// O SelectDropdown mobile precisa do `defaultLabel` sobrescrito DEPOIS
// que o tema avocado-v2 (priority -200) seta `defaultLabel = "All
// Discussions"`. Como `extend()` empilha callbacks na ordem que foram
// registrados, registramos NOSSO extend num initializer que roda mais
// tarde — assim nosso callback executa por último em runtime e nosso
// label vence. Sem isso, em rotas marketplace o botão mostra sempre
// "All Discussions" (override do avocado).
function buildLabelRules(shopPath) {
  const esc = shopPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [[/^\/my\/orders(\/|$)/, 'Pedidos'], [/^\/my\/downloads(\/|$)/, 'Downloads'], [/^\/my\/packages(\/|$)/, 'Pacotes'], [/^\/my\/subscriptions(\/|$)/, 'Assinaturas'], [/^\/my\/marketplace(\/|$)/, 'Marketplace'], [/^\/my\/courses\/\d+/, 'Curso'], [/^\/my\/courses(\/|$)/, 'Meus cursos'], [/^\/courses(\/|$)/, 'Cursos'], [/^\/cart(\/|$)/, 'Carrinho'], [/^\/checkout\/success/, 'Pedido confirmado'], [/^\/checkout(\/|$)/, 'Checkout'], [/^\/bundle\//, 'Pacote'],
  // Produto: vira "Curso" quando a ProductPage publica type=course.
  [/^\/extension\//, courseLabelOr('Produto')], [/^\/item\//, courseLabelOr('Produto')], [/^\/product\//, courseLabelOr('Produto')], [new RegExp('^' + esc + '(\\/|$)'), 'Loja']];
}
function courseLabelOr(fallback) {
  return (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().mpProductType) === 'course' ? 'Curso' : fallback;
}
flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().initializers.add('ramon-marketplace-late', () => {
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_2__.extend)((flarum_forum_components_IndexSidebar__WEBPACK_IMPORTED_MODULE_5___default().prototype), 'items', function (items) {
    var _m$route, _m$route$get, _app$forum10;
    const nav = items.get('nav');
    if (!(nav != null && nav.attrs)) return;

    // Path do route Mithril atual (ex.: "/my/orders/25"). Fallback
    // pro window.location.pathname se m.route ainda não inicializou.
    const raw = typeof m !== 'undefined' && ((_m$route = m.route) == null || (_m$route$get = _m$route.get) == null ? void 0 : _m$route$get.call(_m$route)) || window.location.pathname || '';
    const path = String(raw).split('?')[0];

    // shopPath dinâmico — lido do bootstrap do SPA em todo render do
    // sidebar para que mudanças no admin reflitam imediatamente após
    // refresh, sem JS recompilado.
    const shopPathAttr = String(((_app$forum10 = (flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) == null ? void 0 : _app$forum10.attribute('marketplace_shop_path')) || '/shop');
    const shopPath = shopPathAttr.startsWith('/') ? shopPathAttr : '/' + shopPathAttr;
    const rules = buildLabelRules(shopPath);
    for (const _ref2 of rules) {
      var _ref3 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref2, 2);
      const re = _ref3[0];
      const lbl = _ref3[1];
      if (re.test(path)) {
        nav.attrs.defaultLabel = lbl;
        return;
      }
    }
  });
}, -300);

/***/ },

/***/ "./src/forum/reviewsProfileIntegration.tsx"
/*!*************************************************!*\
  !*** ./src/forum/reviewsProfileIntegration.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ addReviewsProfileTab)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_extend__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/extend */ "flarum/common/extend");
/* harmony import */ var flarum_common_extend__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_extend__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/forum/components/UserPage */ "flarum/forum/components/UserPage");
/* harmony import */ var flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/resolvers/DefaultResolver */ "flarum/common/resolvers/DefaultResolver");
/* harmony import */ var flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _components_ReviewsProfileSection__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./components/ReviewsProfileSection */ "./src/forum/components/ReviewsProfileSection.tsx");






/**
 * Aba "Reviews" no perfil (avaliacoes que o usuario escreveu), ao lado de
 * Posts/Discussoes e da aba Vendedor. Mostra a contagem na frente, como
 * discussions/posts. Separada da pagina de vendedor (que mostra as recebidas).
 * Mesmo padrao de rota/resolver do sellerProfileIntegration (resolver proprio +
 * troca tardia do component quando o avocado carrega).
 */
const ROUTE = 'marketplace.user_reviews';
class CoreReviewsUserPage extends (flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3___default()) {
  oninit(vnode) {
    super.oninit(vnode);
    const username = m.route.param('username');
    const cached = flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().store.all('users').find(u => {
      var _u$slug, _u$username, _u$joinTime;
      return (((_u$slug = u.slug) == null ? void 0 : _u$slug.call(u)) === username || ((_u$username = u.username) == null ? void 0 : _u$username.call(u)) === username) && ((_u$joinTime = u.joinTime) == null ? void 0 : _u$joinTime.call(u));
    });
    if (cached) {
      this.user = cached;
      return;
    }
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().store.find('users', username, {
      bySlug: true
    }).then(u => {
      this.user = u;
      if (u != null && u.displayName) flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().setTitle(u.displayName());
      m.redraw();
    }).catch(() => m.redraw());
  }
  content() {
    return m(_components_ReviewsProfileSection__WEBPACK_IMPORTED_MODULE_5__["default"], {
      user: this.user
    });
  }
}
function addReviewsProfileTab() {
  const resolver = new (flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4___default())(CoreReviewsUserPage, ROUTE);
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().routes)[ROUTE] = {
    path: '/u/:username/reviews',
    resolver
  };
  flarum.reg.onLoad('ramon-avocado', 'forum/components/UserProfilePage', mod => {
    const sample = mod == null ? void 0 : mod.AvocadoUserPostsPage;
    if (!sample) return;
    const Base = Object.getPrototypeOf(sample);
    if (typeof Base !== 'function') return;
    class AvocadoReviewsUserPage extends Base {
      content() {
        return m(_components_ReviewsProfileSection__WEBPACK_IMPORTED_MODULE_5__["default"], {
          user: this.user
        });
      }
    }
    resolver.component = AvocadoReviewsUserPage;
  });

  // Aba "Reviews" — so quando o usuario tem avaliacoes escritas. Contagem na
  // frente do rotulo, como Posts/Discussoes.
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_1__.extend)((flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3___default().prototype), 'navItems', function (items) {
    const user = this.user;
    if (!user || typeof user.attribute !== 'function') return;
    const count = Number(user.attribute('marketplaceReviewsCount') || 0);
    if (count <= 0) return;
    const username = typeof user.slug === 'function' ? user.slug() : user.username();
    items.add('marketplace-reviews', flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2___default().component({
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route(ROUTE, {
        username
      }),
      icon: 'fas fa-star'
    }, [flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.user_reviews.tab'), ' ', m('span.Button-badge', count)]), 45);
  });
}

/***/ },

/***/ "./src/forum/sellerProfileIntegration.tsx"
/*!************************************************!*\
  !*** ./src/forum/sellerProfileIntegration.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ addSellerProfileTab)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var flarum_common_extend__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/common/extend */ "flarum/common/extend");
/* harmony import */ var flarum_common_extend__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_common_extend__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/LinkButton */ "flarum/common/components/LinkButton");
/* harmony import */ var flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/forum/components/UserPage */ "flarum/forum/components/UserPage");
/* harmony import */ var flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/resolvers/DefaultResolver */ "flarum/common/resolvers/DefaultResolver");
/* harmony import */ var flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _components_SellerProfileSection__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./components/SellerProfileSection */ "./src/forum/components/SellerProfileSection.tsx");






/**
 * Aba "Vendedor" no perfil do usuário (substitui a antiga página /loja/{slug}).
 * Vitrine + avaliações ficam numa aba ao lado de Posts/Discussões, vinculadas
 * ao próprio usuário. A aba só aparece em quem tem loja ATIVA
 * (`marketplaceSellerActive`, atributo público do UserResource).
 *
 * Tema avocado: o perfil monta a nav via `page.navItems()` (core), então
 * `extend(UserPage.prototype, 'navItems')` alcança as duas variantes. A página
 * da aba precisa herdar o layout do tema (hero + nav); como o `AvocadoUserBase`
 * só existe depois que o chunk do avocado carrega — e o `mapRoutes` do core
 * captura `route.component` no boot — registramos a rota com um RESOLVER próprio
 * e trocamos `resolver.component` quando o avocado carrega (o `onmatch` lê
 * `this.component` no momento da navegação, então a troca tardia vale). Fora do
 * avocado, cai no core `UserPage`.
 */
const ROUTE = 'marketplace.user_seller';
class CoreSellerUserPage extends (flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3___default()) {
  oninit(vnode) {
    super.oninit(vnode);
    // Carrega o user direto (find por slug), sem o loadUser/show() do core —
    // que dependem do preload da rota e de history.push(routeName). Nesta rota
    // custom isso deixava this.user nulo → loading eterno. Espelha o avocado.
    const username = m.route.param('username');
    const cached = flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().store.all('users').find(u => {
      var _u$slug, _u$username, _u$joinTime;
      return (((_u$slug = u.slug) == null ? void 0 : _u$slug.call(u)) === username || ((_u$username = u.username) == null ? void 0 : _u$username.call(u)) === username) && ((_u$joinTime = u.joinTime) == null ? void 0 : _u$joinTime.call(u));
    });
    if (cached) {
      this.user = cached;
      return;
    }
    flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().store.find('users', username, {
      bySlug: true
    }).then(u => {
      this.user = u;
      if (u != null && u.displayName) flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().setTitle(u.displayName());
      m.redraw();
    }).catch(() => m.redraw());
  }
  content() {
    return m(_components_SellerProfileSection__WEBPACK_IMPORTED_MODULE_5__["default"], {
      user: this.user
    });
  }
}
function addSellerProfileTab() {
  const resolver = new (flarum_common_resolvers_DefaultResolver__WEBPACK_IMPORTED_MODULE_4___default())(CoreSellerUserPage, ROUTE);
  (flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().routes)[ROUTE] = {
    path: '/u/:username/seller',
    resolver
  };

  // No avocado, estende o AvocadoUserBase para herdar hero + nav do tema.
  flarum.reg.onLoad('ramon-avocado', 'forum/components/UserProfilePage', mod => {
    const sample = mod == null ? void 0 : mod.AvocadoUserPostsPage;
    if (!sample) return;
    const Base = Object.getPrototypeOf(sample);
    if (typeof Base !== 'function') return;
    class AvocadoSellerUserPage extends Base {
      content() {
        return m(_components_SellerProfileSection__WEBPACK_IMPORTED_MODULE_5__["default"], {
          user: this.user
        });
      }
    }
    // Atualiza o resolver vivo — o onmatch usa este componente na próxima navegação.
    resolver.component = AvocadoSellerUserPage;
  });

  // Aba "Vendedor" — só em perfis com loja ativa.
  (0,flarum_common_extend__WEBPACK_IMPORTED_MODULE_1__.extend)((flarum_forum_components_UserPage__WEBPACK_IMPORTED_MODULE_3___default().prototype), 'navItems', function (items) {
    const user = this.user;
    if (!user || typeof user.attribute !== 'function' || !user.attribute('marketplaceSellerActive')) return;
    const username = typeof user.slug === 'function' ? user.slug() : user.username();
    items.add('marketplace-seller', flarum_common_components_LinkButton__WEBPACK_IMPORTED_MODULE_2___default().component({
      href: flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().route(ROUTE, {
        username
      }),
      icon: 'fas fa-store'
    }, flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.seller_profile.tab')), 50);
  });
}

/***/ },

/***/ "./src/forum/utils/loginGuard.tsx"
/*!****************************************!*\
  !*** ./src/forum/utils/loginGuard.tsx ***!
  \****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   loginGuard: () => (/* binding */ loginGuard),
/* harmony export */   renderLoginRequired: () => (/* binding */ renderLoginRequired)
/* harmony export */ });
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_0__);

/**
 * Verifica se o usuário está logado. Se não estiver, abre o modal de login
 * do Flarum (padrão: lazy import como o core faz) e retorna false.
 *
 * Uso em oninit():
 *   if (!loginGuard()) return;
 *   this.load();
 *
 * As páginas devem checar `app.session.user` em view() para exibir um
 * placeholder enquanto o modal está aberto, e disparar this.load() via
 * _loadStarted quando o usuário efetuar login.
 */
function loginGuard() {
  if ((flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().session).user) return true;
  flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/LogInModal'));
  return false;
}
function showLoginModal() {
  flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/LogInModal'));
}

/**
 * Bloco visual mínimo exibido enquanto o usuário não está logado.
 * Renderizado na view() das páginas /my/* quando !app.session.user.
 */
function renderLoginRequired(shopHref) {
  const t = k => flarum_forum_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.forum.login_required.' + k);
  return m("div", {
    className: "MpLoginRequired"
  }, m("i", {
    className: "fas fa-lock MpLoginRequired-icon"
  }), m("h2", {
    className: "MpLoginRequired-title"
  }, t('title') || 'Faça login para continuar'), m("p", {
    className: "MpLoginRequired-desc"
  }, t('desc') || 'Você precisa estar logado para acessar esta área.'), m("button", {
    className: "MpBtn MpBtn--primary",
    onclick: showLoginModal
  }, m("i", {
    className: "fas fa-sign-in-alt"
  }), " ", t('btn') || 'Entrar'), shopHref && m("a", {
    href: shopHref,
    config: m.route.link,
    className: "MpBtn MpBtn--outline",
    style: {
      marginLeft: 8
    }
  }, m("i", {
    className: "fas fa-store"
  }), " ", t('go_shop') || 'Ver a loja'));
}
flarum.reg.add('ramon-marketplace', 'forum/utils/loginGuard', { loginGuard: loginGuard,renderLoginRequired: renderLoginRequired, });

/***/ },

/***/ "./src/forum/utils/wishlist.ts"
/*!*************************************!*\
  !*** ./src/forum/utils/wishlist.ts ***!
  \*************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   wishlistStore: () => (/* binding */ wishlistStore)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/forum/app */ "flarum/forum/app");
/* harmony import */ var flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");



/**
 * Store local da wishlist do comprador. Carrega os product_ids uma vez (lazy,
 * no primeiro botão que monta) e mantém em memória. Toggle é otimista, com
 * reversão em erro. Compartilhado por todos os botões de coração da página.
 */
class WishlistStore {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "ids", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", false);
  }
  isLoaded() {
    return this.ids !== null;
  }
  has(id) {
    var _this$ids$has, _this$ids;
    return (_this$ids$has = (_this$ids = this.ids) == null ? void 0 : _this$ids.has(Number(id))) != null ? _this$ids$has : false;
  }
  ensureLoaded() {
    if (this.ids !== null || this.loading || !(flarum_forum_app__WEBPACK_IMPORTED_MODULE_1___default().session).user) return;
    this.loading = true;
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/my/wishlist').then(res => {
      var _res$data;
      this.ids = new Set(((_res$data = res == null ? void 0 : res.data) != null ? _res$data : []).map(d => Number(d.id)));
    }).catch(() => {
      this.ids = new Set();
    }).then(() => {
      this.loading = false;
      m.redraw();
    });
  }
  async toggle(id) {
    const pid = Number(id);
    if (this.ids === null) this.ids = new Set();
    const currently = this.ids.has(pid);
    if (currently) this.ids.delete(pid);else this.ids.add(pid);
    m.redraw();
    try {
      if (currently) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('DELETE', '/marketplace/my/wishlist/' + pid);
      } else {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('POST', '/marketplace/my/wishlist', {
          product_id: pid
        });
      }
      return !currently;
    } catch (e) {
      if (currently) this.ids.add(pid);else this.ids.delete(pid);
      m.redraw();
      throw e;
    }
  }

  /**
   * Remove SEMPRE (DELETE), independente do que o store conhece. Usado pela
   * página da wishlist, que lista itens direto da API sem popular o store —
   * onde um toggle poderia acabar re-adicionando. Reverte o set em erro.
   */
  async remove(id) {
    var _this$ids$has2, _this$ids2, _this$ids3;
    const pid = Number(id);
    const had = (_this$ids$has2 = (_this$ids2 = this.ids) == null ? void 0 : _this$ids2.has(pid)) != null ? _this$ids$has2 : false;
    (_this$ids3 = this.ids) == null || _this$ids3.delete(pid);
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('DELETE', '/marketplace/my/wishlist/' + pid);
    } catch (e) {
      var _this$ids4;
      if (had) (_this$ids4 = this.ids) == null || _this$ids4.add(pid);
      m.redraw();
      throw e;
    }
  }
  reset() {
    this.ids = null;
  }
}
const wishlistStore = new WishlistStore();
flarum.reg.add('ramon-marketplace', 'forum/utils/wishlist', { wishlistStore: wishlistStore, });

/***/ },

/***/ "flarum/common/Component"
/*!*************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/Component')" ***!
  \*************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/Component');

/***/ },

/***/ "flarum/common/app"
/*!*******************************************************!*\
  !*** external "flarum.reg.get('core', 'common/app')" ***!
  \*******************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/app');

/***/ },

/***/ "flarum/common/components/Button"
/*!*********************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/Button')" ***!
  \*********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/Button');

/***/ },

/***/ "flarum/common/components/Dropdown"
/*!***********************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/Dropdown')" ***!
  \***********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/Dropdown');

/***/ },

/***/ "flarum/common/components/Icon"
/*!*******************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/Icon')" ***!
  \*******************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/Icon');

/***/ },

/***/ "flarum/common/components/LinkButton"
/*!*************************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/LinkButton')" ***!
  \*************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/LinkButton');

/***/ },

/***/ "flarum/common/components/LoadingIndicator"
/*!*******************************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/LoadingIndicator')" ***!
  \*******************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/LoadingIndicator');

/***/ },

/***/ "flarum/common/components/Modal"
/*!********************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/Modal')" ***!
  \********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/Modal');

/***/ },

/***/ "flarum/common/components/Page"
/*!*******************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/components/Page')" ***!
  \*******************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/components/Page');

/***/ },

/***/ "flarum/common/extend"
/*!**********************************************************!*\
  !*** external "flarum.reg.get('core', 'common/extend')" ***!
  \**********************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/extend');

/***/ },

/***/ "flarum/common/helpers/humanTime"
/*!*********************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/helpers/humanTime')" ***!
  \*********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/helpers/humanTime');

/***/ },

/***/ "flarum/common/resolvers/DefaultResolver"
/*!*****************************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/resolvers/DefaultResolver')" ***!
  \*****************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/resolvers/DefaultResolver');

/***/ },

/***/ "flarum/common/utils/classList"
/*!*******************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/utils/classList')" ***!
  \*******************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/utils/classList');

/***/ },

/***/ "flarum/common/utils/extractText"
/*!*********************************************************************!*\
  !*** external "flarum.reg.get('core', 'common/utils/extractText')" ***!
  \*********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'common/utils/extractText');

/***/ },

/***/ "flarum/forum/app"
/*!******************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/app')" ***!
  \******************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/app');

/***/ },

/***/ "flarum/forum/components/CommentPost"
/*!*************************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/CommentPost')" ***!
  \*************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/CommentPost');

/***/ },

/***/ "flarum/forum/components/EventPost"
/*!***********************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/EventPost')" ***!
  \***********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/EventPost');

/***/ },

/***/ "flarum/forum/components/HeaderSecondary"
/*!*****************************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/HeaderSecondary')" ***!
  \*****************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/HeaderSecondary');

/***/ },

/***/ "flarum/forum/components/IndexSidebar"
/*!**************************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/IndexSidebar')" ***!
  \**************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/IndexSidebar');

/***/ },

/***/ "flarum/forum/components/LogInModal"
/*!************************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/LogInModal')" ***!
  \************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/LogInModal');

/***/ },

/***/ "flarum/forum/components/Notification"
/*!**************************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/Notification')" ***!
  \**************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/Notification');

/***/ },

/***/ "flarum/forum/components/SessionDropdown"
/*!*****************************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/SessionDropdown')" ***!
  \*****************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/SessionDropdown');

/***/ },

/***/ "flarum/forum/components/UserPage"
/*!**********************************************************************!*\
  !*** external "flarum.reg.get('core', 'forum/components/UserPage')" ***!
  \**********************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'forum/components/UserPage');

/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayLikeToArray.js"
/*!**************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayLikeToArray.js ***!
  \**************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _arrayLikeToArray)
/* harmony export */ });
function _arrayLikeToArray(r, a) {
  (null == a || a > r.length) && (a = r.length);
  for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
  return n;
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayWithHoles.js"
/*!************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayWithHoles.js ***!
  \************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _arrayWithHoles)
/* harmony export */ });
function _arrayWithHoles(r) {
  if (Array.isArray(r)) return r;
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js"
/*!************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js ***!
  \************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _defineProperty)
/* harmony export */ });
/* harmony import */ var _toPropertyKey_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./toPropertyKey.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toPropertyKey.js");

function _defineProperty(e, r, t) {
  return (r = (0,_toPropertyKey_js__WEBPACK_IMPORTED_MODULE_0__["default"])(r)) in e ? Object.defineProperty(e, r, {
    value: t,
    enumerable: !0,
    configurable: !0,
    writable: !0
  }) : e[r] = t, e;
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/iterableToArrayLimit.js"
/*!******************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/iterableToArrayLimit.js ***!
  \******************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _iterableToArrayLimit)
/* harmony export */ });
function _iterableToArrayLimit(r, l) {
  var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  if (null != t) {
    var e,
      n,
      i,
      u,
      a = [],
      f = !0,
      o = !1;
    try {
      if (i = (t = t.call(r)).next, 0 === l) {
        if (Object(t) !== t) return;
        f = !1;
      } else for (; !(f = (e = i.call(t)).done) && (a.push(e.value), a.length !== l); f = !0);
    } catch (r) {
      o = !0, n = r;
    } finally {
      try {
        if (!f && null != t["return"] && (u = t["return"](), Object(u) !== u)) return;
      } finally {
        if (o) throw n;
      }
    }
    return a;
  }
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/nonIterableRest.js"
/*!*************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/nonIterableRest.js ***!
  \*************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _nonIterableRest)
/* harmony export */ });
function _nonIterableRest() {
  throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js"
/*!***********************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js ***!
  \***********************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _slicedToArray)
/* harmony export */ });
/* harmony import */ var _arrayWithHoles_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./arrayWithHoles.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayWithHoles.js");
/* harmony import */ var _iterableToArrayLimit_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./iterableToArrayLimit.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/iterableToArrayLimit.js");
/* harmony import */ var _unsupportedIterableToArray_js__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./unsupportedIterableToArray.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/unsupportedIterableToArray.js");
/* harmony import */ var _nonIterableRest_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./nonIterableRest.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/nonIterableRest.js");




function _slicedToArray(r, e) {
  return (0,_arrayWithHoles_js__WEBPACK_IMPORTED_MODULE_0__["default"])(r) || (0,_iterableToArrayLimit_js__WEBPACK_IMPORTED_MODULE_1__["default"])(r, e) || (0,_unsupportedIterableToArray_js__WEBPACK_IMPORTED_MODULE_2__["default"])(r, e) || (0,_nonIterableRest_js__WEBPACK_IMPORTED_MODULE_3__["default"])();
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toPrimitive.js"
/*!*********************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toPrimitive.js ***!
  \*********************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ toPrimitive)
/* harmony export */ });
/* harmony import */ var _typeof_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./typeof.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/typeof.js");

function toPrimitive(t, r) {
  if ("object" != (0,_typeof_js__WEBPACK_IMPORTED_MODULE_0__["default"])(t) || !t) return t;
  var e = t[Symbol.toPrimitive];
  if (void 0 !== e) {
    var i = e.call(t, r || "default");
    if ("object" != (0,_typeof_js__WEBPACK_IMPORTED_MODULE_0__["default"])(i)) return i;
    throw new TypeError("@@toPrimitive must return a primitive value.");
  }
  return ("string" === r ? String : Number)(t);
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toPropertyKey.js"
/*!***********************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toPropertyKey.js ***!
  \***********************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ toPropertyKey)
/* harmony export */ });
/* harmony import */ var _typeof_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./typeof.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/typeof.js");
/* harmony import */ var _toPrimitive_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./toPrimitive.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toPrimitive.js");


function toPropertyKey(t) {
  var i = (0,_toPrimitive_js__WEBPACK_IMPORTED_MODULE_1__["default"])(t, "string");
  return "symbol" == (0,_typeof_js__WEBPACK_IMPORTED_MODULE_0__["default"])(i) ? i : i + "";
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/typeof.js"
/*!****************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/typeof.js ***!
  \****************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _typeof)
/* harmony export */ });
function _typeof(o) {
  "@babel/helpers - typeof";

  return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) {
    return typeof o;
  } : function (o) {
    return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
  }, _typeof(o);
}


/***/ },

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/unsupportedIterableToArray.js"
/*!************************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/unsupportedIterableToArray.js ***!
  \************************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _unsupportedIterableToArray)
/* harmony export */ });
/* harmony import */ var _arrayLikeToArray_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./arrayLikeToArray.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayLikeToArray.js");

function _unsupportedIterableToArray(r, a) {
  if (r) {
    if ("string" == typeof r) return (0,_arrayLikeToArray_js__WEBPACK_IMPORTED_MODULE_0__["default"])(r, a);
    var t = {}.toString.call(r).slice(8, -1);
    return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? (0,_arrayLikeToArray_js__WEBPACK_IMPORTED_MODULE_0__["default"])(r, a) : void 0;
  }
}


/***/ }

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	const __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		flarum.reg._webpack_runtimes["ramon-marketplace"] ||= __webpack_require__;// Check if module is in cache
/******/ 		const cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		const module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		if (!(moduleId in __webpack_modules__)) {
/******/ 			delete __webpack_module_cache__[moduleId];
/******/ 			const e = new Error("Cannot find module '" + moduleId + "'");
/******/ 			e.code = 'MODULE_NOT_FOUND';
/******/ 			throw e;
/******/ 		}
/******/ 		__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	/* webpack/runtime/compat get default export */
/******/ 	(() => {
/******/ 		// getDefaultExport function for compatibility with non-harmony modules
/******/ 		__webpack_require__.n = (module) => {
/******/ 			const getter = module && module.__esModule ?
/******/ 				() => (module['default']) :
/******/ 				() => (module);
/******/ 			__webpack_require__.d(getter, { a: getter });
/******/ 			return getter;
/******/ 		};
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/define property getters */
/******/ 	(() => {
/******/ 		// define getter/value functions for harmony exports
/******/ 		__webpack_require__.d = (exports, definition) => {
/******/ 			if(Array.isArray(definition)) {
/******/ 				var i = 0;
/******/ 				while(i < definition.length) {
/******/ 					var key = definition[i++];
/******/ 					var binding = definition[i++];
/******/ 					if(!__webpack_require__.o(exports, key)) {
/******/ 						if(binding === 0) {
/******/ 							Object.defineProperty(exports, key, { enumerable: true, value: definition[i++] });
/******/ 						} else {
/******/ 							Object.defineProperty(exports, key, { enumerable: true, get: binding });
/******/ 						}
/******/ 					} else if(binding === 0) { i++; }
/******/ 				}
/******/ 			} else {
/******/ 				for(var key in definition) {
/******/ 					if(__webpack_require__.o(definition, key) && !__webpack_require__.o(exports, key)) {
/******/ 						Object.defineProperty(exports, key, { enumerable: true, get: definition[key] });
/******/ 					}
/******/ 				}
/******/ 			}
/******/ 		};
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/hasOwnProperty shorthand */
/******/ 	(() => {
/******/ 		__webpack_require__.o = (obj, prop) => (Object.prototype.hasOwnProperty.call(obj, prop))
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/make namespace object */
/******/ 	(() => {
/******/ 		// define __esModule on exports
/******/ 		__webpack_require__.r = (exports) => {
/******/ 			if(Symbol.toStringTag) {
/******/ 				Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
/******/ 			}
/******/ 			Object.defineProperty(exports, '__esModule', { value: true });
/******/ 		};
/******/ 	})();
/******/ 	
/************************************************************************/
let __webpack_exports__ = {};
// This entry needs to be wrapped in an IIFE because it needs to be in strict mode.
(() => {
"use strict";
/*!******************!*\
  !*** ./forum.js ***!
  \******************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _src_forum__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./src/forum */ "./src/forum/index.tsx");

})();

module.exports = __webpack_exports__;
/******/ })()
;
//# sourceMappingURL=forum.js.map