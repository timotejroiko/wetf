(function(global, factory) {
	typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define([ "exports" ], factory) : (global = typeof globalThis !== "undefined" ? globalThis : global || self, 
	factory(global));
})(this, function(exports) {
	"use strict";
	const o = exports.Wetf || (exports.Wetf = {});
	class Packer {
		constructor(options = {}) {
			this._compressor = options.compression ?? false;
			this._stringEncoding = [ "utf8-string", "binary", "char-string", "char-list" ].indexOf(options.encoding?.string?.toLowerCase() ?? "") + 1 || 2;
			this._keyEncoding = [ "atom", "binary", "utf8-string", "char-string" ].indexOf(options.encoding?.key?.toLowerCase() ?? "") + 1 || 2;
			this._safeIntEncoding = [ "bigint", "float" ].indexOf(options.encoding?.safeInt?.toLowerCase() ?? "") + 1 || 1;
			this._safeBigIntEncoding = [ "number", "bigint" ].indexOf(options.encoding?.safeBigInt?.toLowerCase() ?? "") + 1 || 1;
			this._nullEncoding = [ "atom", "nil" ].indexOf(options.encoding?.null?.toLowerCase() ?? "") + 1 || 1;
			this._bufferEncoding = [ "binary", "bitbinary", "string" ].indexOf(options.encoding?.buffer?.toLowerCase() ?? "") + 1 || 1;
			this._undefinedEncoding = [ "atom", "null", "ignore" ].indexOf(options.encoding?.undefined?.toLowerCase() ?? "") + 1 || 1;
			this._infinityEncoding = [ "atom", "null", "ignore" ].indexOf(options.encoding?.infinity?.toLowerCase() ?? "") + 1 || 1;
			this._nanEncoding = [ "atom", "null", "ignore" ].indexOf(options.encoding?.nan?.toLowerCase() ?? "") + 1 || 1;
			this._arrayEncoding = [ "list", "improperlist", "tuple" ].indexOf(options.encoding?.array?.toLowerCase() ?? "") + 1 || 3;
			this._useLegacyAtoms = Boolean(options.useLegacyAtoms);
			this._keyCache = options.cacheKeys ?? true ? new Map() : null;
			this._poolSize = Number(options.poolSize) || 1024 * 1024;
			this._u = new Uint8Array(this._poolSize);
			this._v = new DataView(this._u.buffer);
			this._i = 0;
			this._o = 0;
			this._r = 0;
			if (typeof process !== "undefined" && typeof process?.versions?.node === "string") {
				this._b = Buffer.from(this._u.buffer);
				this._e = (string, index) => this._b.write(string, index);
				this._T = typeof process?.versions?.bun === "string" ? 32 : 16;
				if (this._compressor === true) {
					this._compressor = "zlib";
				}
			} else {
				const encoder = new TextEncoder();
				this._e = (string, index) => encoder.encodeInto(string, this._u.subarray(index)).written ?? 0;
				this._b = null;
				this._T = 32;
				if (this._compressor === true) {
					this._compressor = "compressionstream";
				}
				if (typeof navigator === "object") {
					const agent = navigator.userAgent;
					if (agent.includes("Firefox")) {
						this._T = 128;
					} else if (agent.includes("Chrome")) {
						this._T = 384;
					}
				}
			}
			if (this._compressor) {
				if (this._compressor === "zlib") {
					const zlib = typeof process !== "undefined" && typeof process.getBuiltinModule === "function" ? process.getBuiltinModule("node:zlib") : typeof require === "function" ? require("node:zlib") : null;
					if (!zlib) {
						throw new Error("Lazy-loading zlib with ESM requires Node.js 20.16+ or 22.3+. Use zlib in a custom callback or switch to CommonJS.");
					}
					this._z = raw => {
						const comp = zlib.deflateSync(raw);
						return this._compressorOut(comp, raw.length);
					};
				} else if (this._compressor === "compressionstream") {
					this._z = raw => {
						const compression = new CompressionStream("deflate");
						const reader = compression.readable.getReader();
						const writer = compression.writable.getWriter();
						writer.ready.then(() => writer.write(raw)).then(() => writer.ready).then(() => writer.close());
						return this._compressorStreamOut(reader, raw.length);
					};
				} else if (typeof this._compressor === "function") {
					const fn = this._compressor;
					this._z = raw => {
						const comp = fn(raw);
						if ("then" in comp) {
							if (typeof comp.then !== "function") {
								throw new TypeError("Custom compressor returned a non-callable then");
							}
							return comp.then(c => this._compressorOut(c, raw.length));
						}
						return this._compressorOut(comp, raw.length);
					};
				}
			}
		}
		pack(data) {
			this._o = this._i;
			this._r = 0;
			this._expand(10);
			if (this._z) {
				this._loop(data);
				if (this._i === this._o) {
					this._u[this._i++] = 106;
				}
				const raw = this._u.subarray(this._o, this._i);
				return this._z(raw);
			}
			this._u[this._i++] = 131;
			this._loop(data);
			if (this._i - this._o === 1) {
				this._u[this._i++] = 106;
			}
			return this._u.subarray(this._o, this._i);
		}
		_loop(obj) {
			const type = typeof obj;
			switch (type) {
			case "undefined":
				{
					if (this._undefinedEncoding === 3) {
						break;
					}
					if (this._undefinedEncoding === 2) {
						this._loop(null);
						break;
					}
					this._expand(11);
					this._u[this._i] = this._useLegacyAtoms ? 115 : 119;
					this._u[this._i + 1] = 9;
					this._u[this._i + 2] = 117;
					this._v.setUint32(this._i + 3, 1852073318);
					this._v.setUint32(this._i + 7, 1768842596);
					this._i += 11;
					break;
				}

			case "boolean":
				{
					this._expand(7);
					this._u[this._i] = this._useLegacyAtoms ? 115 : 119;
					if (obj) {
						this._u[this._i + 1] = 4;
						this._v.setUint32(this._i + 2, 1953658213);
						this._i += 6;
					} else {
						this._u[this._i + 1] = 5;
						this._u[this._i + 2] = 102;
						this._v.setUint32(this._i + 3, 1634497381);
						this._i += 7;
					}
					break;
				}

			case "string":
			case "symbol":
				{
					if (type === "symbol") {
						obj = obj.toString();
					}
					if (this._stringEncoding === 2) {
						this._expand(obj.length * 3 + 5);
						this._u[this._i++] = 109;
						const temp_i = this._i;
						this._i += 4;
						const written = this._utf(obj);
						this._v.setUint32(temp_i, written);
					} else if (this._stringEncoding === 3) {
						if (obj.length > 65535) {
							throw new RangeError("STRING_EXT payload exceeds 65535 bytes");
						}
						this._expand(obj.length + 3);
						this._u[this._i++] = 107;
						this._v.setUint16(this._i, obj.length);
						this._i += 2;
						if (this._b) {
							this._b.write(obj, this._i, obj.length, "latin1");
							this._i += obj.length;
						} else {
							for (let n = 0; n < obj.length; n++) {
								this._u[this._i++] = obj.charCodeAt(n);
							}
						}
					} else if (this._stringEncoding === 4) {
						this._expand(obj.length * 5 + 6);
						this._u[this._i++] = 108;
						const index = this._i;
						this._i += 4;
						let length = 0;
						for (let n = 0; n < obj.length; n++) {
							let point = obj.codePointAt(n);
							if (point <= 255) {
								this._u[this._i++] = 97;
								this._u[this._i++] = point;
							} else {
								if (point >= 55296 && point <= 57343) {
									point = 65533;
								}
								this._u[this._i++] = 98;
								this._v.setUint32(this._i, point);
								this._i += 4;
								if (point > 65535) {
									n++;
								}
							}
							length++;
						}
						this._v.setUint32(index, length);
						this._u[this._i++] = 106;
					} else {
						this._expand(obj.length * 3 + 3);
						this._u[this._i++] = 107;
						const temp_i = this._i;
						this._i += 2;
						const written = this._utf(obj);
						if (written > 65535) {
							throw new RangeError("STRING_EXT payload exceeds 65535 bytes");
						}
						this._u[temp_i] = written >> 8;
						this._u[temp_i + 1] = written & 255;
					}
					break;
				}

			case "number":
				{
					if (Number.isFinite(obj)) {
						this._expand(11);
						if (Number.isInteger(obj)) {
							const abs = Math.abs(obj);
							const neg = obj < 0;
							if (obj < 256 && !neg) {
								this._u[this._i++] = 97;
								this._u[this._i++] = obj;
							} else if (abs < 2147483648) {
								this._u[this._i] = 98;
								this._v.setInt32(this._i + 1, obj);
								this._i += 5;
							} else if (abs <= Number.MAX_SAFE_INTEGER && this._safeIntEncoding === 1) {
								this._u[this._i] = 110;
								this._u[this._i + 2] = Number(neg);
								if (abs < 4294967296) {
									this._v.setUint32(this._i + 3, abs, true);
									this._u[this._i + 1] = 4;
									this._i += 7;
								} else {
									const lower = abs >>> 0;
									const upper = Math.floor(abs / 4294967296);
									this._v.setUint32(this._i + 3, lower, true);
									if (upper < 256) {
										this._u[this._i + 1] = 5;
										this._u[this._i + 7] = upper;
										this._i += 8;
									} else if (upper < 65536) {
										this._u[this._i + 1] = 6;
										this._u[this._i + 7] = upper & 255;
										this._u[this._i + 8] = upper >> 8;
										this._i += 9;
									} else {
										this._u[this._i + 1] = 7;
										this._u[this._i + 7] = upper & 255;
										this._u[this._i + 8] = upper >> 8 & 255;
										this._u[this._i + 9] = upper >> 16;
										this._i += 10;
									}
								}
							} else {
								this._u[this._i++] = 70;
								this._v.setFloat64(this._i, obj);
								this._i += 8;
							}
						} else {
							this._u[this._i++] = 70;
							this._v.setFloat64(this._i, obj);
							this._i += 8;
						}
					} else if (Number.isNaN(obj)) {
						if (this._nanEncoding === 3) {
							break;
						}
						if (this._nanEncoding === 2) {
							this._loop(null);
							break;
						}
						this._expand(5);
						this._u[this._i] = this._useLegacyAtoms ? 115 : 119;
						this._v.setUint32(this._i + 1, 57565550);
						this._i += 5;
					} else {
						if (this._infinityEncoding === 3) {
							break;
						}
						if (this._infinityEncoding === 2) {
							this._loop(null);
							break;
						}
						this._expand(19);
						this._u[this._i] = this._useLegacyAtoms ? 115 : 119;
						this._u[this._i + 1] = 17;
						if (obj < 0) {
							this._v.setUint32(this._i + 2, 1852139361);
						} else {
							this._v.setUint32(this._i + 2, 1886352233);
						}
						this._v.setUint32(this._i + 6, 1953068645);
						this._v.setUint32(this._i + 10, 1600745062);
						this._v.setUint32(this._i + 14, 1768843636);
						this._u[this._i + 18] = 121;
						this._i += 19;
					}
					break;
				}

			case "bigint":
				{
					if (obj === 0n) {
						this._expand(3);
						if (this._safeBigIntEncoding === 2) {
							this._u[this._i++] = 110;
							this._u[this._i++] = 0;
							this._u[this._i++] = 0;
						} else {
							this._u[this._i++] = 97;
							this._u[this._i++] = 0;
						}
					} else {
						const neg = obj < 0n;
						const abs = neg ? -obj : obj;
						if (abs < 18446744073709551616n) {
							this._expand(11);
							if (this._safeBigIntEncoding === 1 && abs < 2147483648n) {
								if (abs < 256n && !neg) {
									this._u[this._i++] = 97;
									this._v.setBigUint64(this._i++, abs, true);
								} else {
									this._u[this._i++] = 98;
									this._v.setBigInt64(this._i, obj);
									this._u[this._i] = this._u[this._i + 4];
									this._u[this._i + 1] = this._u[this._i + 5];
									this._u[this._i + 2] = this._u[this._i + 6];
									this._u[this._i + 3] = this._u[this._i + 7];
									this._i += 4;
								}
							} else {
								this._u[this._i] = 110;
								this._u[this._i + 2] = Number(neg);
								this._v.setBigUint64(this._i + 3, abs, true);
								for (let n = 10; n >= 3; n--) {
									if (this._u[this._i + n] !== 0) {
										this._u[this._i + 1] = n - 2;
										this._i += n + 1;
										break;
									}
								}
							}
						} else if (abs < 340282366920938463463374607431768211456n) {
							this._expand(19);
							this._u[this._i] = 110;
							this._u[this._i + 2] = Number(neg);
							this._v.setBigUint64(this._i + 3, abs & 18446744073709551615n, true);
							this._v.setBigUint64(this._i + 11, abs >> 64n, true);
							for (let n = 18; n > 10; n--) {
								if (this._u[this._i + n] !== 0) {
									this._u[this._i + 1] = n - 2;
									this._i += n + 1;
									break;
								}
							}
						} else if (abs < 115792089237316195423570985008687907853269984665640564039457584007913129639936n) {
							this._expand(35);
							this._u[this._i] = 110;
							this._u[this._i + 2] = Number(neg);
							const upper = abs >> 128n;
							const lower = abs & 340282366920938463463374607431768211455n;
							this._v.setBigUint64(this._i + 3, lower & 18446744073709551615n, true);
							this._v.setBigUint64(this._i + 11, lower >> 64n, true);
							this._v.setBigUint64(this._i + 19, upper & 18446744073709551615n, true);
							this._v.setBigUint64(this._i + 27, upper >> 64n, true);
							for (let n = 34; n > 18; n--) {
								if (this._u[this._i + n] !== 0) {
									this._u[this._i + 1] = n - 2;
									this._i += n + 1;
									break;
								}
							}
						} else {
							let n = abs;
							const chunks = [];
							while (n > 115792089237316195423570985008687907853269984665640564039457584007913129639935n) {
								const slice = n & 115792089237316195423570985008687907853269984665640564039457584007913129639935n;
								const upper = slice >> 128n;
								const lower = slice & 340282366920938463463374607431768211455n;
								chunks.push(lower & 18446744073709551615n, lower >> 64n, upper & 18446744073709551615n, upper >> 64n);
								n >>= 256n;
							}
							if (n > 340282366920938463463374607431768211455n) {
								const upper = n >> 128n;
								const lower = n & 340282366920938463463374607431768211455n;
								chunks.push(lower & 18446744073709551615n, lower >> 64n, upper & 18446744073709551615n, upper >> 64n);
							} else if (n > 18446744073709551615n) {
								chunks.push(n & 18446744073709551615n, n >> 64n);
							} else if (n > 0n) {
								chunks.push(n);
							}
							const last = chunks[chunks.length - 1];
							const cutoff = last < 4294967296n ? last < 65536n ? last < 256n ? 7 : 6 : last < 16777216n ? 5 : 4 : last < 281474976710656n ? last < 1099511627776n ? 3 : 2 : last < 72057594037927936n ? 1 : 0;
							const size = chunks.length * 8 - cutoff;
							this._expand(chunks.length * 8 + 6);
							if (size < 256) {
								this._u[this._i] = 110;
								this._u[this._i + 1] = size;
								this._u[this._i + 2] = Number(neg);
								this._i += 3;
							} else {
								this._u[this._i] = 111;
								this._v.setUint32(this._i + 1, size);
								this._u[this._i + 5] = Number(neg);
								this._i += 6;
							}
							for (let i = 0; i < chunks.length; i++) {
								const val = chunks[i];
								const offset = this._i + i * 8;
								this._v.setBigUint64(offset, val, true);
							}
							this._i += size;
						}
					}
					break;
				}

			case "object":
				{
					if (obj === null) {
						this._expand(5);
						if (this._nullEncoding === 2) {
							this._u[this._i++] = 106;
						} else {
							this._u[this._i] = this._useLegacyAtoms ? 115 : 119;
							this._v.setUint32(this._i + 1, 57567596);
							this._i += 5;
						}
					} else if (Array.isArray(obj)) {
						this._expand(5);
						if (obj.length === 0) {
							if (this._arrayEncoding === 3) {
								this._u[this._i++] = 104;
								this._u[this._i++] = 0;
							} else {
								this._u[this._i++] = 106;
							}
						} else {
							let size = obj.length;
							let index = this._i + 1;
							let ty = 1;
							const r = this._r;
							if (this._arrayEncoding === 3) {
								if (obj.length < 256) {
									this._u[this._i] = 104;
									this._i += 2;
								} else {
									this._u[this._i] = 105;
									this._i += 5;
									ty = 2;
								}
							} else {
								this._u[this._i] = 108;
								this._i += 5;
								if (this._arrayEncoding === 2) {
									size--;
									ty = 3;
								} else {
									ty = 4;
								}
							}
							for (let i = 0; i < obj.length; i++) {
								const start = this._i - this._o;
								this._loop(obj[i]);
								if (this._i - this._o === start) {
									size--;
								}
							}
							if (r !== this._r) {
								index -= this._r;
							}
							switch (ty) {
							case 1:
								this._u[index] = size;
								break;

							case 2:
								this._v.setUint32(index, size);
								break;

							case 3:
								if (size < 0) {
									this._u[index - 1] = 106;
									this._i = index;
								} else {
									this._v.setUint32(index, size);
								}
								break;

							case 4:
								this._v.setUint32(index, size);
								this._expand(1);
								this._u[this._i++] = 106;
								break;
							}
						}
					} else if (ArrayBuffer.isView(obj)) {
						const data = obj.BYTES_PER_ELEMENT !== 1 ? new Uint8Array(obj.buffer, obj.byteOffset, obj.byteLength) : obj;
						const length = data.length;
						let isBitBinary = false;
						if (this._bufferEncoding === 3) {
							if (length > 65535) {
								throw new RangeError("STRING_EXT payload exceeds 65535 bytes");
							}
							this._expand(length + 3);
							this._u[this._i] = 107;
							this._u[this._i + 1] = length >> 8;
							this._u[this._i + 2] = length & 255;
							this._i += 3;
						} else if (this._bufferEncoding === 2 && length) {
							this._expand(length + 6);
							this._u[this._i] = 77;
							this._v.setUint32(this._i + 1, length);
							this._u[this._i + 5] = 0;
							this._i += 6;
							isBitBinary = true;
						} else {
							this._expand(length + 5);
							this._u[this._i] = 109;
							this._v.setUint32(this._i + 1, length);
							this._i += 5;
						}
						if (length) {
							this._u.set(data, this._i);
							if (isBitBinary) {
								const val = this._u[this._i + length - 1];
								const bitLength = val ? Math.floor(Math.log2(val) + 1) : 1;
								this._u[this._i + length - 1] = val << 8 - bitLength;
								this._u[this._i - 1] = bitLength;
							}
						}
						this._i += length;
					} else {
						switch (Object.prototype.toString.call(obj)) {
						case "[object Map]":
						case "[object Set]":
						case "[object Date]":
						case "[object Error]":
						case "[object ArrayBuffer]":
						case "[object RegExp]":
							return;
						}
						this._expand(6);
						this._u[this._i++] = 116;
						const keys = Object.keys(obj);
						let length = keys.length;
						let index = this._i;
						const r = this._r;
						this._i += 4;
						for (let n = 0; n < keys.length; n++) {
							const key = keys[n];
							const val = obj[key];
							const start = this._i - this._o;
							const keyLength = key.length;
							const latin1 = this._keyEncoding === 4 || this._keyEncoding === 1 && this._useLegacyAtoms;
							const cache = this._keyCache && keyLength > (latin1 ? 8 : 4) ? this._keyCache : null;
							const cached = cache && cache.get(key);
							if (cached) {
								this._expand(cached.length);
								this._u.set(cached, this._i);
								this._i += cached.length;
							} else if (latin1) {
								if (keyLength > 65535) {
									throw new RangeError(this._keyEncoding === 4 ? "STRING_EXT payload exceeds 65535 bytes" : "Atom key exceeds 65535 bytes");
								}
								const size = this._keyEncoding === 4 || keyLength >= 256 ? 2 : 1;
								this._expand(keyLength + size + 1);
								if (size === 1) {
									this._u[this._i++] = 115;
									this._u[this._i++] = keyLength;
								} else {
									this._u[this._i++] = this._keyEncoding === 4 ? 107 : 100;
									this._v.setUint16(this._i, keyLength);
									this._i += 2;
								}
								if (keyLength < this._T || !this._b) {
									for (let k = 0; k < keyLength; k++) {
										this._u[this._i++] = key.charCodeAt(k);
									}
								} else {
									this._i += this._b.write(key, this._i, "latin1");
								}
								if (cache) {
									cache.set(key, this._u.slice(this._i - keyLength - size - 1, this._i));
								}
							} else {
								const possibleLength = keyLength * 3;
								let size = 0;
								this._expand(possibleLength + 5);
								if (this._keyEncoding === 2) {
									this._u[this._i] = 109;
									size = 4;
								} else if (this._keyEncoding === 3) {
									this._u[this._i] = 107;
									size = 2;
								} else if (possibleLength < 256) {
									this._u[this._i] = 119;
									size = 1;
								} else {
									this._u[this._i] = 118;
									size = 2;
								}
								const temp_i = this._i + 1;
								this._i += size + 1;
								const written = this._utf(key);
								if (size === 1) {
									this._u[temp_i] = written;
								} else if (size === 2) {
									if (written > 65535) {
										throw new RangeError(this._keyEncoding === 3 ? "STRING_EXT payload exceeds 65535 bytes" : "Atom key exceeds 65535 bytes");
									}
									this._u[temp_i] = written >> 8;
									this._u[temp_i + 1] = written & 255;
								} else {
									this._v.setUint32(temp_i, written);
								}
								if (cache) {
									cache.set(key, this._u.slice(this._i - written - size - 1, this._i));
								}
							}
							const valueStart = this._i - this._o;
							this._loop(val);
							if (this._i - this._o === valueStart) {
								this._i = this._o + start;
								length--;
							}
						}
						if (r !== this._r) {
							index -= this._r;
						}
						this._v.setUint32(index, length);
					}
					break;
				}
			}
		}
		_expand(r) {
			const n = this._i + r;
			if (n >= this._poolSize) {
				let old;
				if (this._o === 0) {
					this._poolSize = Math.max(this._poolSize * 2, n);
					old = this._u;
					this._u = new Uint8Array(this._poolSize);
				} else {
					old = this._u.subarray(this._o, this._i);
					this._poolSize = Math.max(this._poolSize, old.length + r);
					this._u = new Uint8Array(this._poolSize);
					this._i = old.length;
					this._r = this._o;
					this._o = 0;
				}
				this._v = new DataView(this._u.buffer);
				if (this._b) {
					this._b = Buffer.from(this._u.buffer);
				}
				this._u.set(old);
			}
		}
		_utf(string) {
			const length = string.length;
			if (length < this._T) {
				const actualLength = this._i;
				for (let n = 0; n < length; n++) {
					const c = string.charCodeAt(n);
					if (c < 128) {
						this._u[this._i++] = c;
					} else if (c < 2048) {
						this._u[this._i++] = 192 + (c >> 6);
						this._u[this._i++] = 128 + (c & 63);
					} else if (c < 55296 || c > 57343) {
						this._u[this._i++] = 224 + (c >> 12);
						this._u[this._i++] = 128 + (c >> 6 & 63);
						this._u[this._i++] = 128 + (c & 63);
					} else {
						const next = string.charCodeAt(n + 1);
						if (c < 56320 && next >= 56320 && next <= 57343) {
							const c2 = 65536 + ((c & 1023) << 10) + (next & 1023);
							n++;
							this._u[this._i++] = 240 + (c2 >> 18);
							this._u[this._i++] = 128 + (c2 >> 12 & 63);
							this._u[this._i++] = 128 + (c2 >> 6 & 63);
							this._u[this._i++] = 128 + (c2 & 63);
						} else {
							this._u[this._i++] = 239;
							this._u[this._i++] = 191;
							this._u[this._i++] = 189;
						}
					}
				}
				return this._i - actualLength;
			}
			const written = this._e(string, this._i);
			this._i += written;
			return written;
		}
		_compressorOut(comp, rawSize) {
			const size = comp.length;
			const out = new Uint8Array(size + 6);
			out[0] = 131;
			out[1] = 80;
			out[2] = rawSize >> 24;
			out[3] = rawSize >> 16 & 255;
			out[4] = rawSize >> 8 & 255;
			out[5] = rawSize & 255;
			out.set(comp, 6);
			return out;
		}
		async _compressorStreamOut(reader, rawSize) {
			const chunks = [];
			let size = 0;
			while (true) {
				const {
					done,
					value
				} = await reader.read();
				if (value) {
					chunks.push(value);
					size += value.length;
				}
				if (done) {
					break;
				}
			}
			const out = new Uint8Array(size + 6);
			out[0] = 131;
			out[1] = 80;
			out[2] = rawSize >> 24;
			out[3] = rawSize >> 16 & 255;
			out[4] = rawSize >> 8 & 255;
			out[5] = rawSize & 255;
			let n = 6;
			for (let i = 0; i < chunks.length; i++) {
				const c = chunks[i];
				out.set(c, n);
				n += c.length;
			}
			return out;
		}
	}
	Packer.Packer = Packer;
	Packer.default = Packer;
	o.Packer = Packer;
	class Unpacker {
		constructor(options = {}) {
			this._decompressor = options.decompression;
			this._cacheKeys = Boolean(options.cacheKeys ?? true);
			this._cacheAtoms = Boolean(options.cacheAtoms ?? true);
			this._nilDecoding = [ "null", "array" ].indexOf(options.decoding?.nil?.toLowerCase() ?? "") + 1 || 2;
			this._stringDecoding = [ "utf8", "latin1", "buffer", "uint8array", "array" ].indexOf(options.decoding?.string?.toLowerCase() ?? "") + 1 || 2;
			this._stringKeyDecoding = [ "utf8", "latin1" ].indexOf(options.decoding?.stringKey?.toLowerCase() ?? "") + 1 || 2;
			this._binaryDecoding = [ "utf8", "latin1", "buffer", "uint8array", "array" ].indexOf(options.decoding?.binary?.toLowerCase() ?? "") + 1 || 1;
			this._binaryKeyDecoding = [ "utf8", "latin1" ].indexOf(options.decoding?.binaryKey?.toLowerCase() ?? "") + 1 || 1;
			this._bitbinaryDecoding = [ "utf8", "latin1", "buffer", "uint8array", "array" ].indexOf(options.decoding?.bitbinary?.toLowerCase() ?? "") + 1 || 4;
			this._safebigintDecoding = [ "number", "bigint", "string" ].indexOf(options.decoding?.safebigint?.toLowerCase() ?? "") + 1 || 1;
			this._bigintDecoding = [ "bigint", "string" ].indexOf(options.decoding?.bigint?.toLowerCase() ?? "") + 1 || 1;
			this._listDecoding = [ "array", "string" ].indexOf(options.decoding?.list?.toLowerCase() ?? "") + 1 || 1;
			this._browserStrictLatin1 = Boolean(options.browserStrictLatin1 ?? true);
			this._d = new Uint8Array(0);
			this._v = new DataView(this._d.buffer, this._d.byteOffset, this._d.length);
			this._sd = new Uint8Array(12e3);
			this._sv = new DataView(this._sd.buffer, this._sd.byteOffset, this._sd.length);
			this._sb = null;
			this._b = null;
			this._i = 0;
			this._end = 0;
			if (typeof process !== "undefined" && typeof process?.versions?.node === "string") {
				this._sb = Buffer.from(this._sd.buffer, this._sd.byteOffset, this._sd.length);
				this._b = this._sb;
				this._T = typeof process.versions.bun === "string" ? 8 : 20;
				this._TL = typeof process.versions.bun === "string" ? 8 : 13;
				if (!this._decompressor) {
					this._decompressor = "zlib";
				}
			} else {
				const utfDecoder = new TextDecoder("utf8", {
					ignoreBOM: true
				});
				const latinDecoder = new TextDecoder("latin1");
				this._u = utfDecoder.decode.bind(utfDecoder);
				this._l = latinDecoder.decode.bind(latinDecoder);
				this._T = 32;
				this._TL = 32;
				if (typeof navigator === "object") {
					const agent = navigator.userAgent;
					if (agent.includes("Firefox")) {
						this._T = 32;
						this._TL = 40;
					} else if (agent.includes("Chrome")) {
						this._T = 64;
						this._TL = 128;
					}
				}
				if (!this._decompressor) {
					this._decompressor = "decompressionstream";
				}
			}
			this._atoms = options.atomTable ?? {
				true: true,
				false: false,
				undefined: void 0,
				null: null,
				nil: null,
				nan: NaN,
				infinity: Infinity,
				positive_infinity: Infinity,
				negative_infinity: -Infinity
			};
			this._atomTableLatin = [];
			this._atomTableUtf = [];
			this._keyTableLatin = [];
			this._keyTableUtf = [];
			if (this._cacheAtoms) {
				const encoder = new TextEncoder();
				for (const [ key, value ] of Object.entries(this._atoms)) {
					if (/[\uD800-\uDFFF]/u.test(key)) {
						continue;
					}
					for (const utf of [ true, false ]) {
						const bytes = utf ? encoder.encode(key) : Uint16Array.from({
							length: key.length
						}, (_, i) => key.charCodeAt(i));
						const table = utf ? this._atomTableUtf : this._atomTableLatin;
						const limit = utf || this._browserStrictLatin1 || this._sb ? 255 : 127;
						let node = table[bytes.length] ??= new Map();
						let id = 0;
						let i = 0;
						for (;i < bytes.length; i++) {
							if (bytes[i] > limit) {
								break;
							}
							id = id * 256 + bytes[i];
							if ((i + 1) % 6 === 0 && i + 1 < bytes.length) {
								if (!node.has(id)) {
									node.set(id, new Map());
								}
								node = node.get(id);
								id = 0;
							}
						}
						if (i === bytes.length) {
							node.set(id, value);
						}
					}
				}
			}
		}
		unpack(data) {
			const i = data[0] === 131 ? 1 : 0;
			if (data[i] === 80) {
				if (data.length - i < 5) {
					throw new RangeError("Truncated ETF payload");
				}
				const size = data[i + 1] * 16777216 + (data[i + 2] << 16) + (data[i + 3] << 8) + data[i + 4];
				const raw = data.subarray(i + 5);
				if (this._decompressor === "zlib") {
					const zlib = typeof process !== "undefined" && typeof process.getBuiltinModule === "function" ? process.getBuiltinModule("node:zlib") : typeof require === "function" ? require("node:zlib") : null;
					if (!zlib) {
						throw new Error("Lazy-loading zlib with ESM requires Node.js 20.16+ or 22.3+. Use zlib in a custom callback or switch to CommonJS.");
					}
					const decomp = zlib.inflateSync(raw);
					if (decomp.length !== size) {
						throw new RangeError("Decompressed size does not match ETF header");
					}
					return this.unpack(decomp);
				} else if (this._decompressor === "decompressionstream") {
					const decompression = new DecompressionStream("deflate");
					const reader = decompression.readable.getReader();
					const writer = decompression.writable.getWriter();
					const input = Object.prototype.toString.call(raw.buffer) === "[object SharedArrayBuffer]" ? new Uint8Array(raw) : raw;
					const write = writer.ready.then(() => writer.write(input)).then(() => writer.ready).then(() => writer.close());
					return Promise.all([ write, this._decompressorStreamOut(reader) ]).then(([ , d ]) => {
						if (d.length !== size) {
							throw new RangeError("Decompressed size does not match ETF header");
						}
						return this.unpack(d);
					});
				} else if (typeof this._decompressor === "function") {
					const decomp = this._decompressor(raw);
					if ("then" in decomp) {
						if (typeof decomp.then !== "function") {
							throw new TypeError("Custom decompressor returned a non-callable then");
						}
						return decomp.then(d => {
							if (d.length !== size) {
								throw new RangeError("Decompressed size does not match ETF header");
							}
							return this.unpack(d);
						});
					}
					if (decomp.length !== size) {
						throw new RangeError("Decompressed size does not match ETF header");
					}
					return this.unpack(decomp);
				}
			}
			this._i = i;
			this._end = data.length;
			if (data.length <= this._sd.length) {
				this._sd.set(data);
				this._d = this._sd;
				this._v = this._sv;
				this._b = this._sb;
			} else {
				if (this._sb && Buffer.isBuffer(data)) {
					this._b = data;
					this._d = new Uint8Array(data.buffer, data.byteOffset, data.length);
				} else {
					this._d = !this._sb && Object.prototype.toString.call(data.buffer) === "[object SharedArrayBuffer]" ? new Uint8Array(data) : data;
					this._b = this._sb ? Buffer.from(data.buffer, data.byteOffset, data.length) : null;
				}
				this._v = new DataView(this._d.buffer, this._d.byteOffset, this._d.length);
			}
			const value = this._loop();
			if (this._i > this._end) {
				throw new RangeError("Truncated ETF payload");
			}
			return value;
		}
		_loop() {
			const type = this._d[this._i++];
			switch (type) {
			case 70:
				{
					const float = this._v.getFloat64(this._i);
					this._i += 8;
					return float;
				}

			case 97:
				{
					return this._d[this._i++];
				}

			case 98:
				{
					const int = this._v.getInt32(this._i);
					this._i += 4;
					return int;
				}

			case 99:
				{
					return parseFloat(this._latin(31));
				}

			case 100:
			case 115:
			case 118:
			case 119:
				{
					const wide = type === 100 || type === 118;
					const length = wide ? this._v.getUint16(this._i) : this._d[this._i] | 0;
					this._i += wide ? 2 : 1;
					if (this._cacheAtoms) {
						return this._lookup(length, type >= 118 ? this._atomTableUtf : this._atomTableLatin);
					}
					const atom = type >= 118 ? this._utf(length) : this._latin(length);
					return Object.prototype.hasOwnProperty.call(this._atoms, atom) ? this._atoms[atom] : atom;
				}

			case 104:
			case 105:
			case 108:
				{
					let length;
					if (type === 104) {
						length = this._d[this._i++] | 0;
					} else {
						length = this._v.getUint32(this._i);
						this._i += 4;
					}
					if (type === 108 && this._listDecoding === 2) {
						return this._charList(length);
					}
					if (length > this._end - this._i) {
						throw new RangeError("Truncated ETF payload");
					}
					const array = Array(length);
					for (let i = 0; i < length; i++) {
						array[i] = this._loop();
					}
					if (type === 108) {
						if (this._d[this._i] !== 106) {
							array.push(this._loop());
							return array;
						}
						this._i++;
					}
					return array;
				}

			case 106:
				{
					return this._nilDecoding === 2 ? [] : null;
				}

			case 107:
			case 109:
			case 77:
				{
					let length;
					let code;
					let bits = 8;
					if (type === 107) {
						length = this._v.getUint16(this._i);
						this._i += 2;
						code = this._stringDecoding;
					} else if (type === 109) {
						length = this._v.getUint32(this._i);
						code = this._binaryDecoding;
						this._i += 4;
					} else {
						length = this._v.getUint32(this._i);
						code = this._bitbinaryDecoding;
						bits = this._d[this._i + 4];
						this._i += 5;
					}
					if (length > this._end - this._i) {
						throw new RangeError("Truncated ETF payload");
					}
					if (bits < 8 && length && code < 3) {
						const last = this._d[this._i + length - 1] >> 8 - bits;
						const string = code === 2 ? this._latin(length - 1) : this._utf(length - 1);
						this._i++;
						return string + String.fromCharCode(last);
					}
					if (code === 5) {
						const array = Array(length);
						for (let i = 0; i < length; i++) {
							array[i] = this._d[this._i + i];
						}
						if (bits < 8 && length) {
							array[length - 1] >>= 8 - bits;
						}
						this._i += length;
						return array;
					} else if (code > 2) {
						const slice = this._d.subarray(this._i, this._i + length);
						this._i += length;
						if (code === 3) {
							const buffer = Buffer.allocUnsafe(length);
							buffer.set(slice);
							if (bits < 8 && length) {
								buffer[length - 1] >>= 8 - bits;
							}
							return buffer;
						}
						const uint8 = new Uint8Array(length);
						uint8.set(slice);
						if (bits < 8 && length) {
							uint8[length - 1] >>= 8 - bits;
						}
						return uint8;
					}
					return code === 2 ? this._latin(length) : this._utf(length);
				}

			case 110:
			case 111:
				{
					let length;
					if (type === 110) {
						length = this._d[this._i++] | 0;
					} else {
						length = this._v.getUint32(this._i);
						this._i += 4;
					}
					if (length === 0) {
						this._i += 1;
						return this._safebigintDecoding === 3 ? "0" : this._safebigintDecoding === 1 ? 0 : 0n;
					}
					if (length === 1 && this._d[this._i + 1] === 0) {
						this._i += 2;
						return this._safebigintDecoding === 3 ? "0" : this._safebigintDecoding === 1 ? 0 : 0n;
					}
					const sign = this._d[this._i++];
					const end = this._i + length;
					while (length > 1 && this._d[this._i + length - 1] === 0) {
						length--;
					}
					if (length < 7 || length === 7 && this._d[this._i + 6] < 32) {
						let num = 0;
						if (length === 1) {
							num = this._d[this._i];
						} else if (length === 2) {
							num = (this._d[this._i + 1] << 8) + this._d[this._i];
						} else if (length === 3) {
							num = (this._d[this._i + 2] << 16) + (this._d[this._i + 1] << 8) + this._d[this._i];
						} else if (length === 4) {
							num = this._v.getUint32(this._i, true);
						} else if (length === 5) {
							num = this._d[this._i + 4] * 4294967296 + this._v.getUint32(this._i, true);
						} else if (length === 6) {
							num = ((this._d[this._i + 5] << 8) + this._d[this._i + 4]) * 4294967296 + this._v.getUint32(this._i, true);
						} else {
							num = ((this._d[this._i + 6] << 16) + (this._d[this._i + 5] << 8) + this._d[this._i + 4]) * 4294967296 + this._v.getUint32(this._i, true);
						}
						this._i = end;
						if (sign && num !== 0) {
							num = -num;
						}
						return this._safebigintDecoding === 3 ? num.toString() : this._safebigintDecoding === 1 ? num : BigInt(num);
					}
					let num;
					if (length === 8) {
						num = this._v.getBigUint64(this._i, true);
					} else {
						let left = length;
						num = 0n;
						while (left > 0) {
							if (left >= 8) {
								num <<= 64n;
								num += this._v.getBigUint64(this._i + (left -= 8), true);
							} else if (left >= 4) {
								num <<= 32n;
								num += BigInt(this._v.getUint32(this._i + (left -= 4), true));
							} else if (left >= 2) {
								num <<= 16n;
								num += BigInt(this._v.getUint16(this._i + (left -= 2), true));
							} else {
								num <<= 8n;
								num += BigInt(this._d[this._i]);
								left--;
							}
						}
					}
					this._i = end;
					if (sign) {
						num = -num;
					}
					return this._bigintDecoding === 2 ? num.toString() : num;
				}

			case 116:
				{
					const obj = {};
					const length = this._v.getUint32(this._i);
					this._i += 4;
					for (let i = 0; i < length; i++) {
						const key = this._key();
						if (typeof key === "undefined") {
							this._skip(this._d[this._i++]);
							continue;
						}
						const value = this._loop();
						if (key === "__proto__") {
							Object.defineProperty(obj, key, {
								value: value,
								writable: true,
								enumerable: true,
								configurable: true
							});
						} else {
							obj[key] = value;
						}
					}
					return obj;
				}

			case 103:
			case 88:
				{
					const node = this._loop();
					const id = this._v.getUint32(this._i);
					const serial = this._v.getUint32(this._i + 4);
					const creation = type === 103 ? this._d[this._i + 8] : this._v.getUint32(this._i + 8);
					this._i += type === 103 ? 9 : 12;
					return {
						type: "pid",
						node: node,
						id: id,
						serial: serial,
						creation: creation
					};
				}

			case 113:
				{
					const moduleName = this._loop();
					const functionName = this._loop();
					const arity = this._loop();
					return {
						type: "export",
						module: moduleName,
						function: functionName,
						arity: arity
					};
				}

			case 112:
				{
					this._i += 4;
					const arity = this._d[this._i++];
					if (this._end - this._i < 16) {
						throw new RangeError("Truncated ETF payload");
					}
					const uniq = Array.from(this._d.subarray(this._i, this._i + 16), byte => byte.toString(16).padStart(2, "0")).join("");
					this._i += 16;
					const index = this._v.getUint32(this._i);
					const count = this._v.getUint32(this._i + 4);
					this._i += 8;
					const moduleName = this._loop();
					const oldIndex = this._loop();
					const oldUniq = this._loop();
					const pid = this._loop();
					if (count > this._end - this._i) {
						throw new RangeError("Truncated ETF payload");
					}
					const free = Array(count);
					for (let i = 0; i < count; i++) {
						free[i] = this._loop();
					}
					return {
						type: "function",
						arity: arity,
						uniq: uniq,
						index: index,
						module: moduleName,
						oldIndex: oldIndex,
						oldUniq: oldUniq,
						pid: pid,
						free: free
					};
				}
			}
			return this._skip(type);
		}
		_skip(type) {
			let length = 0;
			let count = 0;
			switch (type) {
			case 70:
				length = 8;
				break;

			case 97:
				length = 1;
				break;

			case 98:
				length = 4;
				break;

			case 99:
				length = 31;
				break;

			case 106:
				break;

			case 100:
			case 107:
			case 118:
				length = this._v.getUint16(this._i);
				this._i += 2;
				break;

			case 115:
			case 119:
				length = this._d[this._i++] | 0;
				break;

			case 109:
			case 77:
				length = this._v.getUint32(this._i);
				this._i += type === 77 ? 5 : 4;
				break;

			case 110:
				length = (this._d[this._i] | 0) + 1;
				this._i++;
				break;

			case 111:
				length = this._v.getUint32(this._i) + 1;
				this._i += 4;
				break;

			case 104:
				count = this._d[this._i++] | 0;
				break;

			case 105:
			case 108:
			case 116:
				count = this._v.getUint32(this._i);
				this._i += 4;
				if (type === 108) {
					count++;
				} else if (type === 116) {
					count *= 2;
				}
				break;

			case 101:
			case 102:
			case 103:
			case 88:
			case 89:
			case 120:
				this._skip(this._d[this._i++]);
				length = type === 101 || type === 102 ? 5 : type === 103 ? 9 : type === 89 ? 8 : 12;
				break;

			case 114:
			case 90:
				length = this._v.getUint16(this._i) * 4 + (type === 90 ? 4 : 1);
				this._i += 2;
				this._skip(this._d[this._i++]);
				break;

			case 113:
				count = 3;
				break;

			case 117:
				count = this._v.getUint32(this._i) + 4;
				this._i += 4;
				break;

			case 112:
				count = this._v.getUint32(this._i + 25) + 4;
				this._i += 29;
				break;

			case 67:
				count = this._v.getUint32(this._i) * 2 + 2;
				this._i += 5;
				break;

			default:
				throw new Error(`Unexpected byte: ${type}`);
			}
			this._i += length;
			if (this._i + count > this._end) {
				throw new RangeError("Truncated ETF payload");
			}
			for (let i = 0; i < count; i++) {
				this._skip(this._d[this._i++]);
			}
			return null;
		}
		_key() {
			const keyType = this._d[this._i];
			if (keyType === 107 || keyType === 109) {
				const opt = keyType === 107 ? this._stringKeyDecoding : this._binaryKeyDecoding;
				const length = keyType === 107 ? this._v.getUint16(this._i + 1) : this._v.getUint32(this._i + 1);
				this._i += keyType === 107 ? 3 : 5;
				if (keyType === 109 && length > this._end - this._i) {
					throw new RangeError("Truncated ETF payload");
				}
				if (length === 0) {
					return "";
				}
				if (length === 1) {
					const byte = this._d[this._i++];
					return opt === 1 && byte >= 128 ? "\ufffd" : String.fromCharCode(byte);
				}
				if (this._cacheKeys && length < 30) {
					return this._lookup(length, opt === 1 ? this._keyTableUtf : this._keyTableLatin);
				}
				return opt === 2 ? this._latin(length) : this._utf(length);
			}
			if (keyType === 100 || keyType === 115 || keyType === 118 || keyType === 119) {
				const wide = keyType === 100 || keyType === 118;
				const length = wide ? this._v.getUint16(this._i + 1) : this._d[this._i + 1] | 0;
				this._i += wide ? 3 : 2;
				if (length === 0) {
					return "";
				}
				if (length === 1) {
					const byte = this._d[this._i++];
					return keyType >= 118 && byte >= 128 ? "\ufffd" : String.fromCharCode(byte);
				}
				if (this._cacheKeys && length < 30) {
					return this._lookup(length, keyType >= 118 ? this._keyTableUtf : this._keyTableLatin);
				}
				return keyType >= 118 ? this._utf(length) : this._latin(length);
			}
			if (keyType === 108) {
				const keyLength = this._v.getUint32(this._i + 1);
				this._i += 5;
				return this._charList(keyLength);
			}
			if (keyType === 70 || keyType === 97 || keyType === 98 || keyType === 99 || keyType === 104 || keyType === 105 || keyType === 106 || keyType === 77 || keyType === 110 || keyType === 111 || keyType === 116) {
				const key = this._loop();
				return typeof key === "string" || typeof key === "symbol" ? key : String(key);
			}
			this._i++;
			this._skip(keyType);
		}
		_lookup(length, table) {
			const d = this._d;
			const v = this._v;
			const s = this._i;
			let n = table[length];
			let id = 0;
			if (n) {
				let i = s;
				const end = s + length;
				for (;n && i + 6 < end; i += 6) {
					n = n.get(v.getUint32(i) * 65536 + v.getUint16(i + 4));
				}
				if (n) {
					switch (end - i) {
					case 1:
						id = d[i];
						break;

					case 2:
						id = v.getUint16(i);
						break;

					case 3:
						id = d[i] * 65536 + v.getUint16(i + 1);
						break;

					case 4:
						id = v.getUint32(i);
						break;

					case 5:
						id = v.getUint32(i) * 256 + d[i + 4];
						break;

					case 6:
						id = v.getUint32(i) * 65536 + v.getUint16(i + 4);
						break;
					}
					const value = n.get(id);
					if (typeof value !== "undefined" || n.has(id)) {
						this._i += length;
						return value;
					}
				}
			}
			const utf = table === this._keyTableUtf || table === this._atomTableUtf;
			const atom = table === this._atomTableLatin || table === this._atomTableUtf;
			const text = utf ? this._utf(length) : this._latin(length);
			const value = atom && Object.prototype.hasOwnProperty.call(this._atoms, text) ? this._atoms[text] : text;
			if (this._i > this._end) {
				throw new RangeError("Truncated ETF payload");
			}
			let node = table[length] ??= new Map();
			const end = this._i;
			let i = s;
			for (;i + 6 < end; i += 6) {
				id = v.getUint32(i) * 65536 + v.getUint16(i + 4);
				let next = node.get(id);
				if (!next) {
					next = new Map();
					node.set(id, next);
				}
				node = next;
			}
			id = 0;
			for (;i < end; i++) {
				id = id * 256 + d[i];
			}
			node.set(id, value);
			return value;
		}
		_charList(length) {
			let string = "";
			for (let i = 0, count = length; i <= count; i++) {
				const pointType = this._d[this._i];
				if (i === count) {
					if (pointType === 106) {
						this._i++;
						break;
					}
					if (pointType === 108) {
						count = this._v.getUint32(this._i + 1);
						this._i += 5;
						i = -1;
						continue;
					}
					if (pointType === 107) {
						const size = this._v.getUint16(this._i + 1);
						this._i += 3;
						return string + this._latin(size);
					}
				}
				if (pointType !== 97 && pointType !== 98 && pointType !== 110 && pointType !== 111) {
					throw new TypeError("Character list elements must be integers");
				}
				const value = this._loop();
				const point = Number(value);
				if (!Number.isInteger(point) || point < 0 || point > 1114111 || point >= 55296 && point <= 57343) {
					throw new RangeError("Character list element is not a Unicode scalar value");
				}
				string += String.fromCodePoint(point);
			}
			return string;
		}
		_utf(length) {
			let str = "";
			let i = this._i;
			const data = this._d;
			if (length < this._T) {
				const l = i + length;
				let byte1 = 0, byte2 = 0, byte3 = 0, byte4 = 0, byte5 = 0, byte6 = 0, byte7 = 0, byte8 = 0;
				while (i < l) {
					if ((byte1 = data[i++]) < 128) {
						if (i < l && (byte2 = data[i]) < 128) {
							if (i + 1 < l && (byte3 = data[i + 1]) < 128) {
								if (i + 2 < l && (byte4 = data[i + 2]) < 128) {
									if (i + 3 < l && (byte5 = data[i + 3]) < 128) {
										if (i + 4 < l && (byte6 = data[i + 4]) < 128) {
											if (i + 5 < l && (byte7 = data[i + 5]) < 128) {
												if (i + 6 < l && (byte8 = data[i + 6]) < 128) {
													str += String.fromCharCode(byte1, byte2, byte3, byte4, byte5, byte6, byte7, byte8);
													i += 7;
													continue;
												} else {
													str += String.fromCharCode(byte1, byte2, byte3, byte4, byte5, byte6, byte7);
													i += 6;
													byte1 = byte8;
												}
											} else {
												str += String.fromCharCode(byte1, byte2, byte3, byte4, byte5, byte6);
												i += 5;
												byte1 = byte7;
											}
										} else {
											str += String.fromCharCode(byte1, byte2, byte3, byte4, byte5);
											i += 4;
											byte1 = byte6;
										}
									} else {
										str += String.fromCharCode(byte1, byte2, byte3, byte4);
										i += 3;
										byte1 = byte5;
									}
								} else {
									str += String.fromCharCode(byte1, byte2, byte3);
									i += 2;
									byte1 = byte4;
								}
							} else {
								str += String.fromCharCode(byte1, byte2);
								i++;
								byte1 = byte3;
							}
						} else {
							str += String.fromCharCode(byte1);
							byte1 = byte2;
						}
						if (i === l) {
							break;
						}
						i++;
					}
					if (byte1 < 194 || byte1 > 244) {
						str += "\ufffd";
						continue;
					}
					const second = i < l ? data[i] : 0;
					if ((second & 192) !== 128 || byte1 === 224 && second < 160 || byte1 === 237 && second > 159 || byte1 === 240 && second < 144 || byte1 === 244 && second > 143) {
						str += "\ufffd";
						continue;
					}
					i++;
					let point = (byte1 & (byte1 < 224 ? 31 : byte1 < 240 ? 15 : 7)) << 6 | second & 63;
					if (byte1 >= 224) {
						const third = i < l ? data[i] : 0;
						if ((third & 192) !== 128) {
							str += "\ufffd";
							continue;
						}
						i++;
						point = point << 6 | third & 63;
						if (byte1 >= 240) {
							const fourth = i < l ? data[i] : 0;
							if ((fourth & 192) !== 128) {
								str += "\ufffd";
								continue;
							}
							i++;
							point = point << 6 | fourth & 63;
						}
					}
					str += point < 65536 ? String.fromCharCode(point) : String.fromCharCode(55296 + (point - 65536 >> 10), 56320 + (point - 65536 & 1023));
				}
			} else {
				str = this._b ? this._b.toString("utf8", i, i + length) : this._u(data.subarray(i, i + length));
			}
			this._i += length;
			return str;
		}
		_latin(length) {
			let str = "";
			const i = this._i;
			const data = this._d;
			if (length < this._TL || this._browserStrictLatin1 && !this._b) {
				let n = i;
				const end = i + length;
				for (;n + 8 < end; n += 8) {
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2], data[n + 3], data[n + 4], data[n + 5], data[n + 6], data[n + 7]);
				}
				switch (end - n) {
				case 1:
					str += String.fromCharCode(data[n]);
					break;

				case 2:
					str += String.fromCharCode(data[n], data[n + 1]);
					break;

				case 3:
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2]);
					break;

				case 4:
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2], data[n + 3]);
					break;

				case 5:
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2], data[n + 3], data[n + 4]);
					break;

				case 6:
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2], data[n + 3], data[n + 4], data[n + 5]);
					break;

				case 7:
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2], data[n + 3], data[n + 4], data[n + 5], data[n + 6]);
					break;

				case 8:
					str += String.fromCharCode(data[n], data[n + 1], data[n + 2], data[n + 3], data[n + 4], data[n + 5], data[n + 6], data[n + 7]);
					break;
				}
			} else {
				str = this._b ? this._b.toString("latin1", i, i + length) : this._l(data.subarray(i, i + length));
			}
			this._i += length;
			return str;
		}
		async _decompressorStreamOut(reader) {
			const chunks = [];
			let size = 0;
			while (true) {
				const {
					done,
					value
				} = await reader.read();
				if (value) {
					chunks.push(value);
					size += value.length;
				}
				if (done) {
					break;
				}
			}
			const out = new Uint8Array(size);
			let n = 0;
			for (let i = 0; i < chunks.length; i++) {
				const c = chunks[i];
				out.set(c, n);
				n += c.length;
			}
			return out;
		}
	}
	Unpacker.Unpacker = Unpacker;
	Unpacker.default = Unpacker;
	o.Unpacker = Unpacker;
});