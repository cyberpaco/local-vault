//#region \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
//#endregion
//#region js/crypto.js
var ITERATIONS = 1e5;
var KEY_LENGTH = 256;
var ALGORITHM = "AES-GCM";
var str2ab = (str) => new TextEncoder().encode(str);
var ab2str = (buf) => new TextDecoder().decode(buf);
var ab2base64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
var base642ab = (base64) => {
	const binaryStr = atob(base64);
	const len = binaryStr.length;
	const bytes = new Uint8Array(len);
	for (let i = 0; i < len; i++) bytes[i] = binaryStr.charCodeAt(i);
	return bytes.buffer;
};
/**
* Derives an AES-GCM key from a password and salt using PBKDF2
*/
async function deriveKey(password, salt) {
	const keyMaterial = await window.crypto.subtle.importKey("raw", str2ab(password), { name: "PBKDF2" }, false, ["deriveBits", "deriveKey"]);
	return window.crypto.subtle.deriveKey({
		name: "PBKDF2",
		salt,
		iterations: ITERATIONS,
		hash: "SHA-256"
	}, keyMaterial, {
		name: ALGORITHM,
		length: KEY_LENGTH
	}, false, ["encrypt", "decrypt"]);
}
/**
* Encrypts a JSON object/string using the provided password
* @param {any} data - Data to encrypt
* @param {string} password - Master password
* @returns {Promise<string>} - JSON string containing salt, iv, and ciphertext (all base64)
*/
async function encryptData(data, password) {
	const salt = window.crypto.getRandomValues(new Uint8Array(16));
	const iv = window.crypto.getRandomValues(new Uint8Array(12));
	const key = await deriveKey(password, salt);
	const encodedData = str2ab(JSON.stringify(data));
	const encryptedContent = await window.crypto.subtle.encrypt({
		name: ALGORITHM,
		iv
	}, key, encodedData);
	const result = {
		salt: ab2base64(salt),
		iv: ab2base64(iv),
		data: ab2base64(encryptedContent)
	};
	return JSON.stringify(result);
}
/**
* Decrypts a vault string using the provided password
* @param {string} encryptedJsonString - The encrypted vault payload
* @param {string} password - Master password
* @returns {Promise<any>} - The decrypted data object
*/
async function decryptData(encryptedJsonString, password) {
	try {
		const payload = JSON.parse(encryptedJsonString);
		const salt = base642ab(payload.salt);
		const iv = base642ab(payload.iv);
		const encryptedContent = base642ab(payload.data);
		const key = await deriveKey(password, salt);
		const decryptedContent = await window.crypto.subtle.decrypt({
			name: ALGORITHM,
			iv: new Uint8Array(iv)
		}, key, encryptedContent);
		return JSON.parse(ab2str(decryptedContent));
	} catch (e) {
		console.error("Decryption failed:", e);
		throw new Error("Invalid password or corrupted vault file.");
	}
}
//#endregion
//#region node_modules/@capacitor/core/dist/index.js
/*! Capacitor: https://capacitorjs.com/ - MIT License */
var ExceptionCode;
(function(ExceptionCode) {
	/**
	* API is not implemented.
	*
	* This usually means the API can't be used because it is not implemented for
	* the current platform.
	*/
	ExceptionCode["Unimplemented"] = "UNIMPLEMENTED";
	/**
	* API is not available.
	*
	* This means the API can't be used right now because:
	*   - it is currently missing a prerequisite, such as network connectivity
	*   - it requires a particular platform or browser version
	*/
	ExceptionCode["Unavailable"] = "UNAVAILABLE";
})(ExceptionCode || (ExceptionCode = {}));
var CapacitorException = class extends Error {
	constructor(message, code, data) {
		super(message);
		this.message = message;
		this.code = code;
		this.data = data;
	}
};
var getPlatformId = (win) => {
	var _a, _b;
	if (win === null || win === void 0 ? void 0 : win.androidBridge) return "android";
	else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) return "ios";
	else return "web";
};
var createCapacitor = (win) => {
	const capCustomPlatform = win.CapacitorCustomPlatform || null;
	const cap = win.Capacitor || {};
	const Plugins = cap.Plugins = cap.Plugins || {};
	const getPlatform = () => {
		return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
	};
	const isNativePlatform = () => getPlatform() !== "web";
	const isPluginAvailable = (pluginName) => {
		const plugin = registeredPlugins.get(pluginName);
		if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) return true;
		if (getPluginHeader(pluginName)) return true;
		return false;
	};
	const getPluginHeader = (pluginName) => {
		var _a;
		return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
	};
	const handleError = (err) => win.console.error(err);
	const registeredPlugins = /* @__PURE__ */ new Map();
	const registerPlugin = (pluginName, jsImplementations = {}) => {
		const registeredPlugin = registeredPlugins.get(pluginName);
		if (registeredPlugin) {
			console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
			return registeredPlugin.proxy;
		}
		const platform = getPlatform();
		const pluginHeader = getPluginHeader(pluginName);
		let jsImplementation;
		const loadPluginImplementation = async () => {
			if (!jsImplementation && platform in jsImplementations) jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
			else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
			return jsImplementation;
		};
		const createPluginMethod = (impl, prop) => {
			var _a, _b;
			if (pluginHeader) {
				const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
				if (methodHeader) if (methodHeader.rtype === "promise") return (options) => cap.nativePromise(pluginName, prop.toString(), options);
				else return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
				else if (impl) return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
			} else if (impl) return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
			else throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
		};
		const createPluginMethodWrapper = (prop) => {
			let remove;
			const wrapper = (...args) => {
				const p = loadPluginImplementation().then((impl) => {
					const fn = createPluginMethod(impl, prop);
					if (fn) {
						const p = fn(...args);
						remove = p === null || p === void 0 ? void 0 : p.remove;
						return p;
					} else throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
				});
				if (prop === "addListener") p.remove = async () => remove();
				return p;
			};
			wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
			Object.defineProperty(wrapper, "name", {
				value: prop,
				writable: false,
				configurable: false
			});
			return wrapper;
		};
		const addListener = createPluginMethodWrapper("addListener");
		const removeListener = createPluginMethodWrapper("removeListener");
		const addListenerNative = (eventName, callback) => {
			const call = addListener({ eventName }, callback);
			const remove = async () => {
				removeListener({
					eventName,
					callbackId: await call
				}, callback);
			};
			const p = new Promise((resolve) => call.then(() => resolve({ remove })));
			p.remove = async () => {
				console.warn(`Using addListener() without 'await' is deprecated.`);
				await remove();
			};
			return p;
		};
		const proxy = new Proxy({}, { get(_, prop) {
			switch (prop) {
				case "$$typeof": return;
				case "toJSON": return () => ({});
				case "addListener": return pluginHeader ? addListenerNative : addListener;
				case "removeListener": return removeListener;
				default: return createPluginMethodWrapper(prop);
			}
		} });
		Plugins[pluginName] = proxy;
		registeredPlugins.set(pluginName, {
			name: pluginName,
			proxy,
			platforms: new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
		});
		return proxy;
	};
	if (!cap.convertFileSrc) cap.convertFileSrc = (filePath) => filePath;
	cap.getPlatform = getPlatform;
	cap.handleError = handleError;
	cap.isNativePlatform = isNativePlatform;
	cap.isPluginAvailable = isPluginAvailable;
	cap.registerPlugin = registerPlugin;
	cap.Exception = CapacitorException;
	cap.DEBUG = !!cap.DEBUG;
	cap.isLoggingEnabled = !!cap.isLoggingEnabled;
	return cap;
};
var initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
var Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
var registerPlugin = Capacitor.registerPlugin;
/**
* Base class web plugins should extend.
*/
var WebPlugin = class {
	constructor() {
		this.listeners = {};
		this.retainedEventArguments = {};
		this.windowListeners = {};
	}
	addListener(eventName, listenerFunc) {
		let firstListener = false;
		if (!this.listeners[eventName]) {
			this.listeners[eventName] = [];
			firstListener = true;
		}
		this.listeners[eventName].push(listenerFunc);
		const windowListener = this.windowListeners[eventName];
		if (windowListener && !windowListener.registered) this.addWindowListener(windowListener);
		if (firstListener) this.sendRetainedArgumentsForEvent(eventName);
		const remove = async () => this.removeListener(eventName, listenerFunc);
		return Promise.resolve({ remove });
	}
	async removeAllListeners() {
		this.listeners = {};
		for (const listener in this.windowListeners) this.removeWindowListener(this.windowListeners[listener]);
		this.windowListeners = {};
	}
	notifyListeners(eventName, data, retainUntilConsumed) {
		const listeners = this.listeners[eventName];
		if (!listeners) {
			if (retainUntilConsumed) {
				let args = this.retainedEventArguments[eventName];
				if (!args) args = [];
				args.push(data);
				this.retainedEventArguments[eventName] = args;
			}
			return;
		}
		listeners.forEach((listener) => listener(data));
	}
	hasListeners(eventName) {
		var _a;
		return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
	}
	registerWindowListener(windowEventName, pluginEventName) {
		this.windowListeners[pluginEventName] = {
			registered: false,
			windowEventName,
			pluginEventName,
			handler: (event) => {
				this.notifyListeners(pluginEventName, event);
			}
		};
	}
	unimplemented(msg = "not implemented") {
		return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
	}
	unavailable(msg = "not available") {
		return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
	}
	async removeListener(eventName, listenerFunc) {
		const listeners = this.listeners[eventName];
		if (!listeners) return;
		const index = listeners.indexOf(listenerFunc);
		this.listeners[eventName].splice(index, 1);
		if (!this.listeners[eventName].length) this.removeWindowListener(this.windowListeners[eventName]);
	}
	addWindowListener(handle) {
		window.addEventListener(handle.windowEventName, handle.handler);
		handle.registered = true;
	}
	removeWindowListener(handle) {
		if (!handle) return;
		window.removeEventListener(handle.windowEventName, handle.handler);
		handle.registered = false;
	}
	sendRetainedArgumentsForEvent(eventName) {
		const args = this.retainedEventArguments[eventName];
		if (!args) return;
		delete this.retainedEventArguments[eventName];
		args.forEach((arg) => {
			this.notifyListeners(eventName, arg);
		});
	}
};
/******** END WEB VIEW PLUGIN ********/
/******** COOKIES PLUGIN ********/
/**
* Safely web encode a string value (inspired by js-cookie)
* @param str The string value to encode
*/
var encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
/**
* Safely web decode a string value (inspired by js-cookie)
* @param str The string value to decode
*/
var decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
var CapacitorCookiesPluginWeb = class extends WebPlugin {
	async getCookies() {
		const cookies = document.cookie;
		const cookieMap = {};
		cookies.split(";").forEach((cookie) => {
			if (cookie.length <= 0) return;
			let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
			key = decode(key).trim();
			value = decode(value).trim();
			cookieMap[key] = value;
		});
		return cookieMap;
	}
	async setCookie(options) {
		try {
			const encodedKey = encode(options.key);
			const encodedValue = encode(options.value);
			const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
			const path = (options.path || "/").replace("path=", "");
			const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
			document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
		} catch (error) {
			return Promise.reject(error);
		}
	}
	async deleteCookie(options) {
		try {
			document.cookie = `${options.key}=; Max-Age=0`;
		} catch (error) {
			return Promise.reject(error);
		}
	}
	async clearCookies() {
		try {
			const cookies = document.cookie.split(";") || [];
			for (const cookie of cookies) document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
		} catch (error) {
			return Promise.reject(error);
		}
	}
	async clearAllCookies() {
		try {
			await this.clearCookies();
		} catch (error) {
			return Promise.reject(error);
		}
	}
};
registerPlugin("CapacitorCookies", { web: () => new CapacitorCookiesPluginWeb() });
/**
* Read in a Blob value and return it as a base64 string
* @param blob The blob value to convert to a base64 string
*/
var readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
	const reader = new FileReader();
	reader.onload = () => {
		const base64String = reader.result;
		resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
	};
	reader.onerror = (error) => reject(error);
	reader.readAsDataURL(blob);
});
/**
* Normalize an HttpHeaders map by lowercasing all of the values
* @param headers The HttpHeaders object to normalize
*/
var normalizeHttpHeaders = (headers = {}) => {
	const originalKeys = Object.keys(headers);
	return Object.keys(headers).map((k) => k.toLocaleLowerCase()).reduce((acc, key, index) => {
		acc[key] = headers[originalKeys[index]];
		return acc;
	}, {});
};
/**
* Builds a string of url parameters that
* @param params A map of url parameters
* @param shouldEncode true if you should encodeURIComponent() the values (true by default)
*/
var buildUrlParams = (params, shouldEncode = true) => {
	if (!params) return null;
	return Object.entries(params).reduce((accumulator, entry) => {
		const [key, value] = entry;
		let encodedValue;
		let item;
		if (Array.isArray(value)) {
			item = "";
			value.forEach((str) => {
				encodedValue = shouldEncode ? encodeURIComponent(str) : str;
				item += `${key}=${encodedValue}&`;
			});
			item.slice(0, -1);
		} else {
			encodedValue = shouldEncode ? encodeURIComponent(value) : value;
			item = `${key}=${encodedValue}`;
		}
		return `${accumulator}&${item}`;
	}, "").substr(1);
};
/**
* Build the RequestInit object based on the options passed into the initial request
* @param options The Http plugin options
* @param extra Any extra RequestInit values
*/
var buildRequestInit = (options, extra = {}) => {
	const output = Object.assign({
		method: options.method || "GET",
		headers: options.headers
	}, extra);
	const type = normalizeHttpHeaders(options.headers)["content-type"] || "";
	if (typeof options.data === "string") output.body = options.data;
	else if (type.includes("application/x-www-form-urlencoded")) {
		const params = new URLSearchParams();
		for (const [key, value] of Object.entries(options.data || {})) params.set(key, value);
		output.body = params.toString();
	} else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
		const form = new FormData();
		if (options.data instanceof FormData) options.data.forEach((value, key) => {
			form.append(key, value);
		});
		else for (const key of Object.keys(options.data)) form.append(key, options.data[key]);
		output.body = form;
		const headers = new Headers(output.headers);
		headers.delete("content-type");
		output.headers = headers;
	} else if (type.includes("application/json") || typeof options.data === "object") output.body = JSON.stringify(options.data);
	return output;
};
var CapacitorHttpPluginWeb = class extends WebPlugin {
	/**
	* Perform an Http request given a set of options
	* @param options Options to build the HTTP request
	*/
	async request(options) {
		const requestInit = buildRequestInit(options, options.webFetchExtra);
		const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
		const url = urlParams ? `${options.url}?${urlParams}` : options.url;
		const response = await fetch(url, requestInit);
		const contentType = response.headers.get("content-type") || "";
		let { responseType = "text" } = response.ok ? options : {};
		if (contentType.includes("application/json")) responseType = "json";
		let data;
		let blob;
		switch (responseType) {
			case "arraybuffer":
			case "blob":
				blob = await response.blob();
				data = await readBlobAsBase64(blob);
				break;
			case "json":
				data = await response.json();
				break;
			default: data = await response.text();
		}
		const headers = {};
		response.headers.forEach((value, key) => {
			headers[key] = value;
		});
		return {
			data,
			headers,
			status: response.status,
			url: response.url
		};
	}
	/**
	* Perform an Http GET request given a set of options
	* @param options Options to build the HTTP request
	*/
	async get(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
	}
	/**
	* Perform an Http POST request given a set of options
	* @param options Options to build the HTTP request
	*/
	async post(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
	}
	/**
	* Perform an Http PUT request given a set of options
	* @param options Options to build the HTTP request
	*/
	async put(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
	}
	/**
	* Perform an Http PATCH request given a set of options
	* @param options Options to build the HTTP request
	*/
	async patch(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
	}
	/**
	* Perform an Http DELETE request given a set of options
	* @param options Options to build the HTTP request
	*/
	async delete(options) {
		return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
	}
};
registerPlugin("CapacitorHttp", { web: () => new CapacitorHttpPluginWeb() });
/******** END HTTP PLUGIN ********/
/******** SYSTEM BARS PLUGIN ********/
/**
* Available status bar styles.
*/
var SystemBarsStyle;
(function(SystemBarsStyle) {
	/**
	* Light system bar content on a dark background.
	*
	* @since 8.0.0
	*/
	SystemBarsStyle["Dark"] = "DARK";
	/**
	* For dark system bar content on a light background.
	*
	* @since 8.0.0
	*/
	SystemBarsStyle["Light"] = "LIGHT";
	/**
	* The style is based on the device appearance or the underlying content.
	* If the device is using Dark mode, the system bars content will be light.
	* If the device is using Light mode, the system bars content will be dark.
	*
	* @since 8.0.0
	*/
	SystemBarsStyle["Default"] = "DEFAULT";
})(SystemBarsStyle || (SystemBarsStyle = {}));
/**
* Available system bar types.
*/
var SystemBarType;
(function(SystemBarType) {
	/**
	* The top status bar on both Android and iOS.
	*
	* @since 8.0.0
	*/
	SystemBarType["StatusBar"] = "StatusBar";
	/**
	* The navigation bar (or gesture bar on iOS) on both Android and iOS.
	*
	* @since 8.0.0
	*/
	SystemBarType["NavigationBar"] = "NavigationBar";
})(SystemBarType || (SystemBarType = {}));
var SystemBarsPluginWeb = class extends WebPlugin {
	async setStyle() {
		this.unavailable("not available for web");
	}
	async setAnimation() {
		this.unavailable("not available for web");
	}
	async show() {
		this.unavailable("not available for web");
	}
	async hide() {
		this.unavailable("not available for web");
	}
};
registerPlugin("SystemBars", { web: () => new SystemBarsPluginWeb() });
//#endregion
//#region node_modules/@capawesome/capacitor-file-picker/dist/esm/web.js
var FilePickerWeb = class extends WebPlugin {
	constructor() {
		super(...arguments);
		this.ERROR_PICK_FILE_CANCELED = "pickFiles canceled.";
	}
	async checkPermissions() {
		throw this.unimplemented("Not implemented on web.");
	}
	async convertHeicToJpeg(_options) {
		throw this.unimplemented("Not implemented on web.");
	}
	async copyFile(_options) {
		throw this.unimplemented("Not implemented on web.");
	}
	async pickFiles(options) {
		const pickedFiles = await this.openFilePicker(options);
		if (!pickedFiles) throw new Error(this.ERROR_PICK_FILE_CANCELED);
		const result = { files: [] };
		for (const pickedFile of pickedFiles) {
			const file = {
				blob: pickedFile,
				modifiedAt: pickedFile.lastModified,
				mimeType: this.getMimeTypeFromUrl(pickedFile),
				name: this.getNameFromUrl(pickedFile),
				path: void 0,
				size: this.getSizeFromUrl(pickedFile)
			};
			if (options === null || options === void 0 ? void 0 : options.readData) file.data = await this.getDataFromFile(pickedFile);
			result.files.push(file);
		}
		return result;
	}
	async pickDirectory() {
		throw this.unimplemented("Not implemented on web.");
	}
	async pickImages(options) {
		return this.pickFiles(Object.assign({ types: ["image/*"] }, options));
	}
	async pickMedia(options) {
		return this.pickFiles(Object.assign({ types: ["image/*", "video/*"] }, options));
	}
	async pickVideos(options) {
		return this.pickFiles(Object.assign({ types: ["video/*"] }, options));
	}
	async requestPermissions(_options) {
		throw this.unimplemented("Not implemented on web.");
	}
	async openFilePicker(options) {
		var _a;
		const accept = ((_a = options === null || options === void 0 ? void 0 : options.types) === null || _a === void 0 ? void 0 : _a.join(",")) || "";
		const limit = (options === null || options === void 0 ? void 0 : options.limit) === void 0 ? 0 : options.limit;
		return new Promise((resolve) => {
			let onChangeFired = false;
			const input = document.createElement("input");
			input.type = "file";
			input.accept = accept;
			input.multiple = limit === 0;
			const hasCancelEvent = "oncancel" in input;
			const onChangeHandler = () => {
				onChangeFired = true;
				removeAllListeners();
				resolve(Array.from(input.files || []));
			};
			const onCancelHandler = () => {
				removeAllListeners();
				resolve(void 0);
			};
			const onFocusHandler = async () => {
				await this.wait(500);
				if (onChangeFired) return;
				removeAllListeners();
				resolve(void 0);
			};
			const removeAllListeners = () => {
				input.removeEventListener("change", onChangeHandler);
				if (hasCancelEvent) input.removeEventListener("cancel", onCancelHandler);
				else window.removeEventListener("focus", onFocusHandler);
			};
			input.addEventListener("change", onChangeHandler, { once: true });
			if (hasCancelEvent) input.addEventListener("cancel", onCancelHandler, { once: true });
			else window.addEventListener("focus", onFocusHandler, { once: true });
			input.click();
		});
	}
	async getDataFromFile(file) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.readAsDataURL(file);
			reader.onload = () => {
				resolve((typeof reader.result === "string" ? reader.result : "").split("base64,")[1] || "");
			};
			reader.onerror = (error) => {
				reject(error);
			};
		});
	}
	getNameFromUrl(file) {
		return file.name;
	}
	getMimeTypeFromUrl(file) {
		return file.type;
	}
	getSizeFromUrl(file) {
		return file.size;
	}
	async wait(delayMs) {
		return new Promise((resolve) => setTimeout(resolve, delayMs));
	}
};
//#endregion
//#region node_modules/@capawesome/capacitor-file-picker/dist/esm/index.js
var FilePicker = registerPlugin("FilePicker", { web: () => new FilePickerWeb() });
//#endregion
//#region node_modules/@capacitor/synapse/dist/synapse.mjs
function s(t) {
	t.CapacitorUtils.Synapse = new Proxy({}, { get(e, n) {
		return new Proxy({}, { get(w, o) {
			return (c, p, r) => {
				const i = t.Capacitor.Plugins[n];
				if (i === void 0) {
					r(/* @__PURE__ */ new Error(`Capacitor plugin ${n} not found`));
					return;
				}
				if (typeof i[o] != "function") {
					r(/* @__PURE__ */ new Error(`Method ${o} not found in Capacitor plugin ${n}`));
					return;
				}
				(async () => {
					try {
						p(await i[o](c));
					} catch (a) {
						r(a);
					}
				})();
			};
		} });
	} });
}
function u(t) {
	t.CapacitorUtils.Synapse = new Proxy({}, { get(e, n) {
		return t.cordova.plugins[n];
	} });
}
function f(t = !1) {
	typeof window > "u" || (window.CapacitorUtils = window.CapacitorUtils || {}, window.Capacitor !== void 0 && !t ? s(window) : window.cordova !== void 0 && u(window));
}
//#endregion
//#region node_modules/@capacitor/filesystem/dist/esm/definitions.js
var Directory;
(function(Directory) {
	/**
	* The Documents directory.
	* On iOS it's the app's documents directory.
	* Use this directory to store user-generated content.
	* On Android it's the Public Documents folder, so it's accessible from other apps.
	* It's not accessible on Android 10 unless the app enables legacy External Storage
	* by adding `android:requestLegacyExternalStorage="true"` in the `application` tag
	* in the `AndroidManifest.xml`.
	* On Android 11 or newer the app can only access the files/folders the app created.
	*
	* @since 1.0.0
	*/
	Directory["Documents"] = "DOCUMENTS";
	/**
	* The Data directory.
	* On iOS it will use the Documents directory.
	* On Android it's the directory holding application files.
	* Files will be deleted when the application is uninstalled.
	*
	* @since 1.0.0
	*/
	Directory["Data"] = "DATA";
	/**
	* The Library directory.
	* On iOS it will use the Library directory.
	* On Android it's the directory holding application files.
	* Files will be deleted when the application is uninstalled.
	*
	* @since 1.1.0
	*/
	Directory["Library"] = "LIBRARY";
	/**
	* The Cache directory.
	* Can be deleted in cases of low memory, so use this directory to write app-specific files.
	* that your app can re-create easily.
	*
	* @since 1.0.0
	*/
	Directory["Cache"] = "CACHE";
	/**
	* The external directory.
	* On iOS it will use the Documents directory.
	* On Android it's the directory on the primary shared/external
	* storage device where the application can place persistent files it owns.
	* These files are internal to the applications, and not typically visible
	* to the user as media.
	* Files will be deleted when the application is uninstalled.
	*
	* @since 1.0.0
	*/
	Directory["External"] = "EXTERNAL";
	/**
	* The external storage directory.
	* On iOS it will use the Documents directory.
	* On Android it's the primary shared/external storage directory.
	* It's not accessible on Android 10 unless the app enables legacy External Storage
	* by adding `android:requestLegacyExternalStorage="true"` in the `application` tag
	* in the `AndroidManifest.xml`.
	* It's not accessible on Android 11 or newer.
	*
	* @since 1.0.0
	*/
	Directory["ExternalStorage"] = "EXTERNAL_STORAGE";
	/**
	* The external cache directory.
	* On iOS it will use the Documents directory.
	* On Android it's the primary shared/external cache.
	*
	* @since 7.1.0
	*/
	Directory["ExternalCache"] = "EXTERNAL_CACHE";
	/**
	* The Library directory without cloud backup. Used in iOS.
	* On Android it's the directory holding application files.
	*
	* @since 7.1.0
	*/
	Directory["LibraryNoCloud"] = "LIBRARY_NO_CLOUD";
	/**
	* A temporary directory for iOS.
	* On Android it's the directory holding the application cache.
	*
	* @since 7.1.0
	*/
	Directory["Temporary"] = "TEMPORARY";
})(Directory || (Directory = {}));
var Encoding;
(function(Encoding) {
	/**
	* Eight-bit UCS Transformation Format
	*
	* @since 1.0.0
	*/
	Encoding["UTF8"] = "utf8";
	/**
	* Seven-bit ASCII, a.k.a. ISO646-US, a.k.a. the Basic Latin block of the
	* Unicode character set
	* This encoding is only supported on Android.
	*
	* @since 1.0.0
	*/
	Encoding["ASCII"] = "ascii";
	/**
	* Sixteen-bit UCS Transformation Format, byte order identified by an
	* optional byte-order mark
	* This encoding is only supported on Android.
	*
	* @since 1.0.0
	*/
	Encoding["UTF16"] = "utf16";
})(Encoding || (Encoding = {}));
//#endregion
//#region \0vite/preload-helper.js
var scriptRel = "modulepreload";
var assetsURL = function(dep) {
	return "/" + dep;
};
var seen = {};
var __vitePreload = function preload(baseModule, deps, importerUrl) {
	let promise = Promise.resolve();
	if (deps && deps.length > 0) {
		const links = document.getElementsByTagName("link");
		const cspNonceMeta = document.querySelector("meta[property=csp-nonce]");
		const cspNonce = cspNonceMeta?.nonce || cspNonceMeta?.getAttribute("nonce");
		function allSettled(promises) {
			return Promise.all(promises.map((p) => Promise.resolve(p).then((value) => ({
				status: "fulfilled",
				value
			}), (reason) => ({
				status: "rejected",
				reason
			}))));
		}
		promise = allSettled(deps.map((dep) => {
			dep = assetsURL(dep, importerUrl);
			if (dep in seen) return;
			seen[dep] = true;
			const isCss = dep.endsWith(".css");
			const cssSelector = isCss ? "[rel=\"stylesheet\"]" : "";
			if (!!importerUrl) for (let i = links.length - 1; i >= 0; i--) {
				const link = links[i];
				if (link.href === dep && (!isCss || link.rel === "stylesheet")) return;
			}
			else if (document.querySelector(`link[href="${dep}"]${cssSelector}`)) return;
			const link = document.createElement("link");
			link.rel = isCss ? "stylesheet" : scriptRel;
			if (!isCss) link.as = "script";
			link.crossOrigin = "";
			link.href = dep;
			if (cspNonce) link.setAttribute("nonce", cspNonce);
			document.head.appendChild(link);
			if (isCss) return new Promise((res, rej) => {
				link.addEventListener("load", res);
				link.addEventListener("error", () => rej(/* @__PURE__ */ new Error(`Unable to preload CSS for ${dep}`)));
			});
		}));
	}
	function handlePreloadError(err) {
		const e = new Event("vite:preloadError", { cancelable: true });
		e.payload = err;
		window.dispatchEvent(e);
		if (!e.defaultPrevented) throw err;
	}
	return promise.then((res) => {
		for (const item of res || []) {
			if (item.status !== "rejected") continue;
			handlePreloadError(item.reason);
		}
		return baseModule().catch(handlePreloadError);
	});
};
//#endregion
//#region node_modules/@capacitor/filesystem/dist/esm/index.js
var Filesystem = registerPlugin("Filesystem", { web: () => __vitePreload(() => import("./web-Bh0tb-xJ.js").then((m) => new m.FilesystemWeb()), []) });
f();
//#endregion
//#region node_modules/@capacitor/preferences/dist/esm/index.js
var Preferences = registerPlugin("Preferences", { web: () => __vitePreload(() => import("./web-xcDxHunm.js").then((m) => new m.PreferencesWeb()), []) });
//#endregion
//#region js/fs.js
var INTERNAL_VAULT_PATH = "internal_vault.vault";
var PREF_NAME_KEY = "lastVaultFileName";
/**
* Checks if we have a saved vault file from a previous session
*/
async function initRememberedFile() {
	const { value: name } = await Preferences.get({ key: PREF_NAME_KEY });
	if (name) try {
		await Filesystem.stat({
			path: INTERNAL_VAULT_PATH,
			directory: Directory.Data
		});
		return name;
	} catch {
		await Preferences.remove({ key: PREF_NAME_KEY });
	}
	return null;
}
/**
* Prompts user to select a vault file natively
*/
async function selectVaultFile() {
	try {
		const file = (await FilePicker.pickFiles({ multiple: false })).files[0];
		const name = file.name;
		let vaultData = "";
		vaultData = (await Filesystem.readFile({
			path: file.path,
			encoding: Encoding.UTF8
		})).data;
		await Filesystem.writeFile({
			path: INTERNAL_VAULT_PATH,
			data: vaultData,
			directory: Directory.Data,
			encoding: Encoding.UTF8
		});
		await Preferences.set({
			key: PREF_NAME_KEY,
			value: name
		});
		return name;
	} catch (e) {
		console.error("File selection error:", e);
		return null;
	}
}
/**
* Creates a new empty vault file internally
*/
async function createNewVaultFile() {
	const name = `my_data.vault`;
	await Filesystem.writeFile({
		path: INTERNAL_VAULT_PATH,
		data: "",
		directory: Directory.Data,
		encoding: Encoding.UTF8
	});
	await Preferences.set({
		key: PREF_NAME_KEY,
		value: name
	});
	return name;
}
/**
* Reads the content of the currently active internal vault
*/
async function readVaultFile() {
	return (await Filesystem.readFile({
		path: INTERNAL_VAULT_PATH,
		directory: Directory.Data,
		encoding: Encoding.UTF8
	})).data;
}
/**
* Writes content to the internal vault
*/
async function writeVaultFile(contents) {
	await Filesystem.writeFile({
		path: INTERNAL_VAULT_PATH,
		data: contents,
		directory: Directory.Data,
		encoding: Encoding.UTF8
	});
}
/**
* Exports data to the public Documents folder
*/
async function exportToTxt(textContent) {
	try {
		await Filesystem.writeFile({
			path: `vault_export_${Date.now()}.txt`,
			data: textContent,
			directory: Directory.Documents,
			encoding: Encoding.UTF8
		});
		return true;
	} catch (e) {
		console.error("Export error:", e);
		return false;
	}
}
//#endregion
//#region js/store.js
var entries = [];
function setEntries(newEntries) {
	entries = newEntries || [];
}
function getEntries() {
	return entries;
}
function addEntry(entry) {
	if (!entry.id) entry.id = crypto.randomUUID();
	if (!entry.date) entry.date = (/* @__PURE__ */ new Date()).toISOString();
	entries.push(entry);
}
function updateEntry(updatedEntry) {
	const index = entries.findIndex((e) => e.id === updatedEntry.id);
	if (index !== -1) entries[index] = updatedEntry;
}
function deleteEntry(id) {
	entries = entries.filter((e) => e.id !== id);
}
function getAllTags() {
	const tags = /* @__PURE__ */ new Set();
	entries.forEach((entry) => {
		if (entry.tags && Array.isArray(entry.tags)) entry.tags.forEach((tag) => tags.add(tag.toLowerCase()));
	});
	return Array.from(tags).sort();
}
function searchEntries(query) {
	if (!query || query.trim() === "") return [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
	const lowerQuery = query.toLowerCase();
	if (lowerQuery.startsWith("#")) {
		const tagSearch = lowerQuery.slice(1).trim();
		return entries.filter((entry) => entry.tags && entry.tags.some((tag) => tag.toLowerCase().includes(tagSearch))).sort((a, b) => new Date(b.date) - new Date(a.date));
	}
	return entries.filter((entry) => {
		return entry.title && entry.title.toLowerCase().includes(lowerQuery) || entry.username && entry.username.toLowerCase().includes(lowerQuery) || entry.tags && entry.tags.some((tag) => tag.toLowerCase().includes(lowerQuery));
	}).sort((a, b) => new Date(b.date) - new Date(a.date));
}
function generateExportText() {
	let text = "SECURE VAULT BACKUP\n";
	text += "Exported on: " + (/* @__PURE__ */ new Date()).toLocaleString() + "\n";
	text += "=================================================\n\n";
	[...entries].sort((a, b) => new Date(b.date) - new Date(a.date)).forEach((entry) => {
		text += `Title: ${entry.title || "N/A"}\n`;
		text += `Username/Email: ${entry.username || "N/A"}\n`;
		text += `Password: ${entry.password || "N/A"}\n`;
		text += `Tags: ${entry.tags ? entry.tags.join(", ") : "N/A"}\n`;
		text += `Date: ${new Date(entry.date).toLocaleString()}\n`;
		text += `ID: ${entry.id}\n`;
		text += "-------------------------------------------------\n";
	});
	return text;
}
//#endregion
//#region node_modules/@pantrist/capacitor-plugin-ml-kit-text-recognition/dist/esm/index.js
var CapacitorPluginMlKitTextRecognition = registerPlugin("CapacitorPluginMlKitTextRecognition", { web: () => __vitePreload(() => import("./web-C-O_QnMT.js").then((m) => new m.CapacitorPluginMlKitTextRecognitionWeb()), []) });
//#endregion
//#region js/ocr.js
var _imgNaturalW = 0;
var _imgNaturalH = 0;
async function preloadWorker() {}
/**
* Full OCR pipeline — using Google ML Kit Native APIs
* Returns array of { text, x, y, w, h } in original image coordinates.
*/
async function recognizeImage(file) {
	const original = await createImageBitmap(file);
	_imgNaturalW = original.width;
	_imgNaturalH = original.height;
	const base64Data = await new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => {
			const base64 = reader.result.split(",")[1];
			resolve(base64);
		};
		reader.onerror = reject;
		reader.readAsDataURL(file);
	});
	try {
		const result = await CapacitorPluginMlKitTextRecognition.detectText({ base64Image: base64Data });
		const mappedWords = [];
		if (result && result.blocks) for (const block of result.blocks) for (const line of block.lines) for (const element of line.elements) {
			const { left, top, right, bottom } = element.boundingBox;
			mappedWords.push({
				text: element.text.trim(),
				x: Math.round(left),
				y: Math.round(top),
				w: Math.round(right - left),
				h: Math.round(bottom - top),
				confidence: 100
			});
		}
		return mappedWords.filter((w) => w.text.length > 0);
	} catch (e) {
		console.error("Native ML Kit OCR failed:", e);
		return [];
	}
}
function getImageDimensions() {
	return {
		w: _imgNaturalW,
		h: _imgNaturalH
	};
}
//#endregion
//#region js/app.js
var $ = (id) => document.getElementById(id);
var authScreen = $("auth-screen");
var dashboardScreen = $("dashboard-screen");
var authForm = $("auth-form");
var masterPassword = $("master-password");
var btnSelectFile = $("btn-select-file");
var btnCreate = $("btn-create");
var btnUnlock = $("btn-unlock");
var selectedFileName = $("selected-file-name");
var authError = $("auth-error");
var strengthBarWrap = $("strength-bar-wrap");
var strengthBar = $("strength-bar");
var strengthLabel = $("strength-label");
var _createMode = false;
var searchInput = $("search-input");
var entriesList = $("entries-list");
var hashtagBar = $("hashtag-bar");
var btnExport = $("btn-export");
var btnAddEntry = $("btn-add-entry");
var editorSheet = $("editor-sheet");
var editorBackdrop = $("editor-backdrop");
var editorTitle = $("editor-title");
var btnCloseEditor = $("btn-close-editor");
var btnSaveEntry = $("btn-save-entry");
var entryForm = $("entry-form");
var entryId = $("entry-id");
var entryDate = $("entry-date");
var entryTitle = $("entry-title");
var entryUsername = $("entry-username");
var entryPassword = $("entry-password");
var entryTags = $("entry-tags");
var btnOcrCamera = $("btn-ocr-camera");
var btnOcrUpload = $("btn-ocr-upload");
var btnDeleteEntry = $("btn-delete-entry");
var ocrFileInput = $("ocr-file-input");
var ocrFullscreen = $("ocr-fullscreen");
var ocrProcessingOvl = $("ocr-processing-overlay");
var ocrImage = $("ocr-image");
var ocrWordsContainer = $("ocr-words-container");
var btnCloseOcr = $("btn-close-ocr");
var btnOcrDone = $("btn-ocr-done");
var wordPopup = $("word-popup");
var wordEditInput = $("word-edit-input");
var currentPassword = "";
var activeWordEl = null;
function showScreen(id) {
	[authScreen, dashboardScreen].forEach((s) => s.classList.remove("active"));
	$(id).classList.add("active");
}
document.addEventListener("DOMContentLoaded", async () => {
	const name = await initRememberedFile();
	if (name) {
		selectedFileName.textContent = name;
		btnUnlock.disabled = !masterPassword.value;
	}
});
btnSelectFile.addEventListener("click", async () => {
	const name = await selectVaultFile();
	if (name) {
		selectedFileName.textContent = name;
		btnUnlock.disabled = !masterPassword.value;
		authError.textContent = "";
	}
});
masterPassword.addEventListener("input", () => {
	btnUnlock.disabled = selectedFileName.textContent === "No vault file selected" || !masterPassword.value;
	if (_createMode) updateStrengthBar(masterPassword.value);
});
function updateStrengthBar(pw) {
	if (!pw) {
		strengthBar.style.width = "0%";
		strengthLabel.textContent = "—";
		strengthBar.style.backgroundColor = "";
		return;
	}
	const score = (window.zxcvbn ? window.zxcvbn(pw.slice(0, 100)) : { score: 0 }).score;
	const pct = [
		8,
		28,
		52,
		76,
		100
	][score];
	const colors = [
		"#B03A2E",
		"#C4621D",
		"#C4A21D",
		"#2D7A4F",
		"#2D5A3D"
	];
	const labels = [
		"Very weak",
		"Weak",
		"Fair",
		"Strong",
		"Very strong"
	];
	strengthBar.style.width = pct + "%";
	strengthBar.style.backgroundColor = colors[score];
	strengthLabel.textContent = labels[score];
	strengthLabel.style.color = colors[score];
}
function setCreateMode(on) {
	_createMode = on;
	if (on) {
		strengthBarWrap.classList.remove("hidden");
		updateStrengthBar(masterPassword.value);
	} else strengthBarWrap.classList.add("hidden");
}
btnCreate.addEventListener("click", async () => {
	setCreateMode(true);
	if (!masterPassword.value) {
		masterPassword.focus();
		authError.textContent = "Enter a master password first.";
		return;
	}
	const name = await createNewVaultFile();
	if (name) {
		selectedFileName.textContent = name;
		await writeVaultFile(await encryptData([], masterPassword.value));
		btnUnlock.disabled = false;
		authError.textContent = "New vault created. Now tap Unlock.";
		authError.style.color = "var(--c-success)";
	}
});
btnSelectFile.addEventListener("click", () => setCreateMode(false), { once: false });
authForm.addEventListener("submit", async (e) => {
	e.preventDefault();
	authError.textContent = "";
	authError.style.color = "";
	currentPassword = masterPassword.value;
	try {
		setEntries(await decryptData(await readVaultFile(), currentPassword));
		showScreen("dashboard-screen");
		renderDashboard();
		(/* @__PURE__ */ preloadWorker()).catch(() => {});
	} catch (err) {
		authError.textContent = err.message || "Incorrect password or corrupted file.";
	}
});
function renderDashboard() {
	renderHashtags();
	renderEntries();
}
function renderHashtags() {
	const tags = getAllTags();
	hashtagBar.innerHTML = "";
	tags.forEach((tag) => {
		const chip = document.createElement("button");
		chip.className = "hashtag-chip";
		chip.textContent = `#${tag}`;
		chip.onclick = () => {
			searchInput.value = `#${tag}`;
			renderEntries();
		};
		hashtagBar.appendChild(chip);
	});
}
function renderEntries() {
	const results = searchEntries(searchInput.value);
	entriesList.innerHTML = "";
	if (!results.length) {
		entriesList.innerHTML = "<p class=\"empty-state\">No entries yet. Tap + New Entry to start.</p>";
		return;
	}
	results.forEach((entry) => {
		const card = document.createElement("div");
		card.className = "entry-card";
		card.onclick = () => openEditor(entry);
		const dateStr = new Date(entry.date).toLocaleDateString(void 0, {
			year: "numeric",
			month: "short",
			day: "numeric"
		});
		const tagsHtml = (entry.tags || []).map((t) => `<span class="entry-tag">#${t}</span>`).join("");
		card.innerHTML = `
            <div class="entry-row">
                <span class="entry-title">${escHtml(entry.title)}</span>
                <span class="entry-date">${dateStr}</span>
            </div>
            ${entry.username ? `<div class="entry-username">${escHtml(entry.username)}</div>` : ""}
            ${tagsHtml ? `<div class="entry-tags">${tagsHtml}</div>` : ""}
        `;
		entriesList.appendChild(card);
	});
}
function escHtml(str) {
	return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
searchInput.addEventListener("input", renderEntries);
btnExport.addEventListener("click", async () => {
	await exportToTxt(generateExportText());
});
function openEditor(entry = null) {
	entryForm.reset();
	if (entry) {
		editorTitle.textContent = "Edit Entry";
		entryId.value = entry.id;
		entryDate.value = entry.date;
		entryTitle.value = entry.title;
		entryUsername.value = entry.username || "";
		entryPassword.value = entry.password || "";
		entryTags.value = (entry.tags || []).join(", ");
		btnDeleteEntry.style.display = "";
	} else {
		editorTitle.textContent = "New Entry";
		entryId.value = entryDate.value = "";
		btnDeleteEntry.style.display = "none";
	}
	editorSheet.classList.add("active");
}
function closeEditor() {
	editorSheet.classList.remove("active");
}
btnAddEntry.addEventListener("click", () => openEditor());
btnCloseEditor.addEventListener("click", closeEditor);
editorBackdrop.addEventListener("click", closeEditor);
btnSaveEntry.addEventListener("click", async () => {
	if (!entryTitle.value.trim()) {
		entryTitle.focus();
		return;
	}
	const tags = entryTags.value.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean);
	const data = {
		id: entryId.value || void 0,
		date: entryId.value ? entryDate.value : void 0,
		title: entryTitle.value.trim(),
		username: entryUsername.value.trim(),
		password: entryPassword.value,
		tags
	};
	if (data.id) updateEntry(data);
	else addEntry(data);
	try {
		await writeVaultFile(await encryptData(getEntries(), currentPassword));
		renderDashboard();
		closeEditor();
	} catch (err) {
		alert("Failed to save: " + err.message);
	}
});
btnDeleteEntry.addEventListener("click", async () => {
	const id = entryId.value;
	if (!id) return;
	if (!confirm("Delete this entry permanently?")) return;
	deleteEntry(id);
	try {
		await writeVaultFile(await encryptData(getEntries(), currentPassword));
		renderDashboard();
		closeEditor();
	} catch (err) {
		alert("Failed to delete: " + err.message);
	}
});
document.querySelectorAll(".btn-toggle-password").forEach((btn) => {
	btn.addEventListener("click", () => {
		const isPassword = entryPassword.type === "password";
		entryPassword.type = isPassword ? "text" : "password";
		btn.querySelector(".eye-show").style.display = isPassword ? "none" : "";
		btn.querySelector(".eye-hide").style.display = isPassword ? "" : "none";
	});
});
btnOcrCamera.addEventListener("click", () => {
	ocrFileInput.setAttribute("capture", "environment");
	ocrFileInput.click();
});
btnOcrUpload.addEventListener("click", () => {
	ocrFileInput.removeAttribute("capture");
	ocrFileInput.click();
});
ocrFileInput.addEventListener("change", async (e) => {
	const file = e.target.files?.[0];
	e.target.value = "";
	if (!file) return;
	await startOcrFlow(file);
});
async function startOcrFlow(file) {
	ocrFullscreen.classList.remove("hidden");
	ocrProcessingOvl.classList.remove("hidden");
	ocrWordsContainer.innerHTML = "";
	wordPopup.classList.add("hidden");
	try {
		const words = await recognizeImage(file);
		const imgUrl = URL.createObjectURL(file);
		await new Promise((resolve) => {
			ocrImage.onload = resolve;
			ocrImage.src = imgUrl;
		});
		ocrProcessingOvl.classList.add("hidden");
		renderWordHighlights(words);
	} catch (err) {
		ocrProcessingOvl.classList.add("hidden");
		alert("OCR failed: " + err.message);
		closeOcr();
	}
}
function renderWordHighlights(words) {
	ocrWordsContainer.innerHTML = "";
	const imgRect = ocrImage.getBoundingClientRect();
	const layerRect = ocrImage.parentElement.getBoundingClientRect();
	const { w: natW, h: natH } = getImageDimensions();
	const scaleX = imgRect.width / natW;
	const scaleY = imgRect.height / natH;
	const offX = imgRect.left - layerRect.left;
	const offY = imgRect.top - layerRect.top;
	words.forEach((word) => {
		const el = document.createElement("div");
		el.className = "ocr-word-hit";
		el.textContent = "";
		el.style.left = `${offX + word.x * scaleX}px`;
		el.style.top = `${offY + word.y * scaleY}px`;
		el.style.width = `${word.w * scaleX}px`;
		el.style.height = `${word.h * scaleY}px`;
		el.dataset.word = word.text;
		el.dataset.ox = word.x;
		el.dataset.oy = word.y;
		el.dataset.ow = word.w;
		el.dataset.oh = word.h;
		el.addEventListener("click", (e) => {
			e.stopPropagation();
			selectWord(el, word.text);
		});
		ocrWordsContainer.appendChild(el);
	});
}
function selectWord(el, text) {
	if (activeWordEl) activeWordEl.classList.remove("active");
	el.classList.add("active");
	activeWordEl = el;
	wordEditInput.value = text;
	const elRect = el.getBoundingClientRect();
	const pw = 280, ph = 130;
	let left = elRect.left;
	let top = elRect.bottom + 8;
	if (left + pw > window.innerWidth - 12) left = window.innerWidth - pw - 12;
	if (top + ph > window.innerHeight - 12) top = elRect.top - ph - 8;
	wordPopup.style.left = `${Math.max(12, left)}px`;
	wordPopup.style.top = `${Math.max(12, top)}px`;
	wordPopup.classList.remove("hidden");
	wordEditInput.focus();
}
document.addEventListener("click", (e) => {
	if (!wordPopup.contains(e.target) && !e.target.classList.contains("ocr-word-hit")) {
		wordPopup.classList.add("hidden");
		if (activeWordEl) {
			activeWordEl.classList.remove("active");
			activeWordEl = null;
		}
	}
});
document.querySelectorAll(".word-action-btn").forEach((btn) => {
	btn.addEventListener("click", () => {
		const field = btn.dataset.field;
		const value = wordEditInput.value.trim();
		if (!value) return;
		switch (field) {
			case "title":
				entryTitle.value = entryTitle.value ? entryTitle.value + " " + value : value;
				break;
			case "username":
				entryUsername.value = value;
				break;
			case "password":
				entryPassword.value = value;
				break;
			case "tag":
				entryTags.value = entryTags.value ? entryTags.value + ", " + value : value;
				break;
		}
		flash(btn);
		wordPopup.classList.add("hidden");
		if (activeWordEl) {
			activeWordEl.classList.remove("active");
			activeWordEl = null;
		}
	});
});
function flash(el) {
	el.style.background = "var(--c-accent)";
	el.style.color = "#fff";
	setTimeout(() => {
		el.style.background = "";
		el.style.color = "";
	}, 400);
}
function closeOcr() {
	ocrFullscreen.classList.add("hidden");
	wordPopup.classList.add("hidden");
	if (activeWordEl) {
		activeWordEl.classList.remove("active");
		activeWordEl = null;
	}
	URL.revokeObjectURL(ocrImage.src);
}
btnCloseOcr.addEventListener("click", closeOcr);
btnOcrDone.addEventListener("click", closeOcr);
window.addEventListener("resize", () => {
	const hits = [...ocrWordsContainer.querySelectorAll(".ocr-word-hit")];
	if (!hits.length) return;
	renderWordHighlights(hits.map((el) => ({
		text: el.dataset.word,
		x: parseFloat(el.dataset.ox),
		y: parseFloat(el.dataset.oy),
		w: parseFloat(el.dataset.ow),
		h: parseFloat(el.dataset.oh)
	})));
});
//#endregion
export { WebPlugin as n, buildRequestInit as r, Encoding as t };
