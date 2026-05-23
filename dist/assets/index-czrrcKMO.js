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
var Filesystem = registerPlugin("Filesystem", { web: () => __vitePreload(() => import("./web-BRPW7Uv6.js").then((m) => new m.FilesystemWeb()), []) });
f();
//#endregion
//#region node_modules/@capacitor/preferences/dist/esm/index.js
var Preferences = registerPlugin("Preferences", { web: () => __vitePreload(() => import("./web-CWzsNi8u.js").then((m) => new m.PreferencesWeb()), []) });
//#endregion
//#region js/usb-export.js
var UsbExport = registerPlugin("UsbExport", { web: {
	pickFolder: async () => {
		throw new Error("USB export only available on native device");
	},
	writeFile: async () => {
		throw new Error("USB export only available on native device");
	},
	writeBase64File: async () => {
		throw new Error("USB export only available on native device");
	}
} });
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
		const vaultData = (await Filesystem.readFile({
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
* Exports vault data (txt + images) to a USB drive chosen by the user.
* Opens the native folder picker so the user can navigate to their USB drive.
* @param {string} textContent - unencrypted text export
* @param {Object} images - { entryId: base64JpegString } from getAllImagesDecrypted()
*/
async function exportToUsb(textContent, images = {}) {
	try {
		const { uri: folderUri } = await UsbExport.pickFolder();
		const txtFileName = `local_vault_export_${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19)}.txt`;
		await UsbExport.writeFile({
			folderUri,
			fileName: txtFileName,
			data: textContent,
			mimeType: "text/plain"
		});
		const imageEntries = Object.entries(images);
		for (const [entryId, base64Jpeg] of imageEntries) await UsbExport.writeBase64File({
			folderUri,
			fileName: `images/${entryId}.jpg`,
			data: base64Jpeg,
			mimeType: "image/jpeg"
		});
		return {
			success: true,
			count: imageEntries.length
		};
	} catch (e) {
		console.error("USB Export error:", e);
		return {
			success: false,
			error: e.message || String(e)
		};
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
	if (!entry.id) if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") entry.id = crypto.randomUUID();
	else entry.id = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
		var r = Math.random() * 16 | 0;
		return (c == "x" ? r : r & 3 | 8).toString(16);
	});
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
		if (entry.customFields && entry.customFields.length > 0) entry.customFields.forEach((f) => {
			text += `${f.key}: ${f.value}\n`;
		});
		text += `Tags: ${entry.tags ? entry.tags.join(", ") : "N/A"}\n`;
		text += `Date: ${new Date(entry.date).toLocaleString()}\n`;
		text += `ID: ${entry.id}\n`;
		text += "-------------------------------------------------\n";
	});
	return text;
}
//#endregion
//#region node_modules/@pantrist/capacitor-plugin-ml-kit-text-recognition/dist/esm/index.js
var CapacitorPluginMlKitTextRecognition = registerPlugin("CapacitorPluginMlKitTextRecognition", { web: () => __vitePreload(() => import("./web-h0CscrIi.js").then((m) => new m.CapacitorPluginMlKitTextRecognitionWeb()), []) });
//#endregion
//#region js/ocr.js
var _imgNaturalW = 0;
var _imgNaturalH = 0;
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
//#region node_modules/@capacitor/camera/dist/esm/definitions.js
/**
* @deprecated This enum is only meant to be used for deprecated `getPhoto` method.
* It will be removed in a future major version of the plugin, along with `getPhoto`.
*/
var CameraSource;
(function(CameraSource) {
	/**
	* Prompts the user to select either the photo album or take a photo.
	*/
	CameraSource["Prompt"] = "PROMPT";
	/**
	* Take a new photo using the camera.
	*/
	CameraSource["Camera"] = "CAMERA";
	/**
	* Pick an existing photo from the gallery or photo album.
	*/
	CameraSource["Photos"] = "PHOTOS";
})(CameraSource || (CameraSource = {}));
var CameraDirection;
(function(CameraDirection) {
	CameraDirection["Rear"] = "REAR";
	CameraDirection["Front"] = "FRONT";
})(CameraDirection || (CameraDirection = {}));
/**
* @deprecated This enum is only meant to be used for `ImageOptions` in deprecated `getPhoto` method.
* It will be removed in a future major version of the plugin, along with `getPhoto`.
*/
var CameraResultType;
(function(CameraResultType) {
	CameraResultType["Uri"] = "uri";
	CameraResultType["Base64"] = "base64";
	CameraResultType["DataUrl"] = "dataUrl";
})(CameraResultType || (CameraResultType = {}));
var MediaType;
(function(MediaType) {
	MediaType[MediaType["Photo"] = 0] = "Photo";
	MediaType[MediaType["Video"] = 1] = "Video";
})(MediaType || (MediaType = {}));
var MediaTypeSelection;
(function(MediaTypeSelection) {
	MediaTypeSelection[MediaTypeSelection["Photo"] = 0] = "Photo";
	MediaTypeSelection[MediaTypeSelection["Video"] = 1] = "Video";
	MediaTypeSelection[MediaTypeSelection["All"] = 2] = "All";
})(MediaTypeSelection || (MediaTypeSelection = {}));
var EncodingType;
(function(EncodingType) {
	EncodingType[EncodingType["JPEG"] = 0] = "JPEG";
	EncodingType[EncodingType["PNG"] = 1] = "PNG";
})(EncodingType || (EncodingType = {}));
/**
* Error codes returned by the Camera plugin.
* These values match the `code` field on rejected promises.
*
* @since 8.2.0
*/
var CameraErrorCode;
(function(CameraErrorCode) {
	/**
	* Camera access was denied by the user.
	*/
	CameraErrorCode["CameraPermissionDenied"] = "OS-PLUG-CAMR-0003";
	/**
	* Photo library / gallery access was denied by the user.
	*/
	CameraErrorCode["GalleryPermissionDenied"] = "OS-PLUG-CAMR-0005";
	/**
	* No camera hardware is available on the device.
	*/
	CameraErrorCode["NoCameraAvailable"] = "OS-PLUG-CAMR-0007";
	/**
	* The user cancelled the take photo action.
	*/
	CameraErrorCode["TakePhotoCancelled"] = "OS-PLUG-CAMR-0006";
	/**
	* Failed to take photo.
	*/
	CameraErrorCode["TakePhotoFailed"] = "OS-PLUG-CAMR-0010";
	/**
	* The take photo action received invalid arguments.
	* @platform ios
	*/
	CameraErrorCode["TakePhotoInvalidArguments"] = "OS-PLUG-CAMR-0014";
	/**
	* The selected file contains invalid image data.
	* @platform ios
	*/
	CameraErrorCode["InvalidImageData"] = "OS-PLUG-CAMR-0008";
	/**
	* Failed to edit image.
	*/
	CameraErrorCode["EditPhotoFailed"] = "OS-PLUG-CAMR-0009";
	/**
	* The user cancelled the edit photo action.
	*/
	CameraErrorCode["EditPhotoCancelled"] = "OS-PLUG-CAMR-0013";
	/**
	* The URI parameter for editing is empty.
	* @platform android
	*/
	CameraErrorCode["EditPhotoEmptyUri"] = "OS-PLUG-CAMR-0024";
	/**
	* Failed to retrieve an image from the gallery.
	*/
	CameraErrorCode["ImageNotFound"] = "OS-PLUG-CAMR-0011";
	/**
	* Failed to process the selected image.
	*/
	CameraErrorCode["ProcessImageFailed"] = "OS-PLUG-CAMR-0012";
	/**
	* Failed to choose media from the gallery.
	*/
	CameraErrorCode["ChooseMediaFailed"] = "OS-PLUG-CAMR-0018";
	/**
	* The user cancelled choosing media from the gallery.
	*/
	CameraErrorCode["ChooseMediaCancelled"] = "OS-PLUG-CAMR-0020";
	/**
	* Failed to retrieve the media file path.
	* @platform android
	*/
	CameraErrorCode["MediaPathError"] = "OS-PLUG-CAMR-0021";
	/**
	* Failed to retrieve an image from the provided URI.
	*/
	CameraErrorCode["FetchImageFromUriFailed"] = "OS-PLUG-CAMR-0028";
	/**
	* Failed to record video.
	*/
	CameraErrorCode["RecordVideoFailed"] = "OS-PLUG-CAMR-0016";
	/**
	* The user cancelled the video recording.
	*/
	CameraErrorCode["RecordVideoCancelled"] = "OS-PLUG-CAMR-0017";
	/**
	* Failed to retrieve a video from the gallery.
	* @platform ios
	*/
	CameraErrorCode["VideoNotFound"] = "OS-PLUG-CAMR-0025";
	/**
	* Failed to play video.
	*/
	CameraErrorCode["PlayVideoFailed"] = "OS-PLUG-CAMR-0023";
	/**
	* Failed to encode the media result.
	* @platform ios
	*/
	CameraErrorCode["EncodeResultFailed"] = "OS-PLUG-CAMR-0019";
	/**
	* The selected file does not exist.
	*/
	CameraErrorCode["FileNotFound"] = "OS-PLUG-CAMR-0027";
	/**
	* Invalid argument provided to a plugin method.
	* @platform android
	*/
	CameraErrorCode["InvalidArgument"] = "OS-PLUG-CAMR-0031";
	/**
	* A general plugin error occurred.
	* @platform ios
	*/
	CameraErrorCode["GeneralError"] = "OS-PLUG-CAMR-0026";
})(CameraErrorCode || (CameraErrorCode = {}));
//#endregion
//#region node_modules/@capacitor/camera/dist/esm/web.js
var CameraWeb = class extends WebPlugin {
	async takePhoto(options) {
		return new Promise(async (resolve, reject) => {
			if (options.webUseInput) this.takePhotoCameraInputExperience(options, resolve, reject);
			else this.takePhotoCameraExperience(options, resolve, reject);
		});
	}
	async recordVideo(_options) {
		throw this.unimplemented("recordVideo is not implemented on Web.");
	}
	async playVideo(_options) {
		throw this.unimplemented("playVideo is not implemented on Web.");
	}
	async chooseFromGallery(options) {
		return new Promise(async (resolve, reject) => {
			this.galleryInputExperience(options, resolve, reject);
		});
	}
	async editPhoto(_options) {
		throw this.unimplemented("editPhoto is not implemented on Web.");
	}
	async editURIPhoto(_options) {
		throw this.unimplemented("editURIPhoto is not implemented on Web.");
	}
	async getPhoto(options) {
		return new Promise(async (resolve, reject) => {
			if (options.webUseInput || options.source === CameraSource.Photos) this.fileInputExperience(options, resolve, reject);
			else if (options.source === CameraSource.Prompt) {
				let actionSheet = document.querySelector("pwa-action-sheet");
				if (!actionSheet) {
					actionSheet = document.createElement("pwa-action-sheet");
					document.body.appendChild(actionSheet);
				}
				actionSheet.header = options.promptLabelHeader || "Photo";
				actionSheet.cancelable = false;
				actionSheet.options = [{ title: options.promptLabelPhoto || "From Photos" }, { title: options.promptLabelPicture || "Take Picture" }];
				actionSheet.addEventListener("onSelection", async (e) => {
					if (e.detail === 0) this.fileInputExperience(options, resolve, reject);
					else this.cameraExperience(options, resolve, reject);
				});
			} else this.cameraExperience(options, resolve, reject);
		});
	}
	async pickImages(_options) {
		return new Promise(async (resolve, reject) => {
			this.multipleFileInputExperience(resolve, reject);
		});
	}
	async cameraExperience(options, resolve, reject) {
		await this._setupPWACameraModal(options.direction, (photo) => this._getCameraPhoto(photo, options), () => this.fileInputExperience(options, resolve, reject), resolve, reject);
	}
	fileInputExperience(options, resolve, reject) {
		let input = document.querySelector("#_capacitor-camera-input");
		const cleanup = () => {
			var _a;
			(_a = input.parentNode) === null || _a === void 0 || _a.removeChild(input);
		};
		if (!input) {
			input = document.createElement("input");
			input.id = "_capacitor-camera-input";
			input.type = "file";
			input.hidden = true;
			document.body.appendChild(input);
			input.addEventListener("change", (_e) => {
				const file = input.files[0];
				let format = "jpeg";
				if (file.type === "image/png") format = "png";
				else if (file.type === "image/gif") format = "gif";
				if (options.resultType === "dataUrl" || options.resultType === "base64") {
					const reader = new FileReader();
					reader.addEventListener("load", () => {
						if (options.resultType === "dataUrl") resolve({
							dataUrl: reader.result,
							format
						});
						else if (options.resultType === "base64") {
							const b64 = reader.result.split(",")[1];
							resolve({
								base64String: b64,
								format
							});
						}
						cleanup();
					});
					reader.readAsDataURL(file);
				} else {
					resolve({
						webPath: URL.createObjectURL(file),
						format
					});
					cleanup();
				}
			});
			input.addEventListener("cancel", (_e) => {
				reject(new CapacitorException("User cancelled photos app"));
				cleanup();
			});
		}
		input.accept = "image/*";
		input.capture = true;
		if (options.source === CameraSource.Photos || options.source === CameraSource.Prompt) input.removeAttribute("capture");
		else if (options.direction === CameraDirection.Front) input.capture = "user";
		else if (options.direction === CameraDirection.Rear) input.capture = "environment";
		input.click();
	}
	multipleFileInputExperience(resolve, reject) {
		let input = document.querySelector("#_capacitor-camera-input-multiple");
		const cleanup = () => {
			var _a;
			(_a = input.parentNode) === null || _a === void 0 || _a.removeChild(input);
		};
		if (!input) {
			input = document.createElement("input");
			input.id = "_capacitor-camera-input-multiple";
			input.type = "file";
			input.hidden = true;
			input.multiple = true;
			document.body.appendChild(input);
			input.addEventListener("change", (_e) => {
				const photos = [];
				for (let i = 0; i < input.files.length; i++) {
					const file = input.files[i];
					let format = "jpeg";
					if (file.type === "image/png") format = "png";
					else if (file.type === "image/gif") format = "gif";
					photos.push({
						webPath: URL.createObjectURL(file),
						format
					});
				}
				resolve({ photos });
				cleanup();
			});
			input.addEventListener("cancel", (_e) => {
				reject(new CapacitorException("User cancelled photos app"));
				cleanup();
			});
		}
		input.accept = "image/*";
		input.click();
	}
	_getCameraPhoto(photo, options) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			const format = this._getFileFormat(photo);
			if (options.resultType === "uri") resolve({
				webPath: URL.createObjectURL(photo),
				format,
				saved: false
			});
			else {
				reader.readAsDataURL(photo);
				reader.onloadend = () => {
					const r = reader.result;
					if (options.resultType === "dataUrl") resolve({
						dataUrl: r,
						format,
						saved: false
					});
					else resolve({
						base64String: r.split(",")[1],
						format,
						saved: false
					});
				};
				reader.onerror = (e) => {
					reject(e);
				};
			}
		});
	}
	async takePhotoCameraExperience(options, resolve, reject) {
		await this._setupPWACameraModal(options.cameraDirection, (photo) => {
			var _a;
			return this._buildPhotoMediaResult(photo, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false);
		}, () => this.takePhotoCameraInputExperience(options, resolve, reject), resolve, reject);
	}
	takePhotoCameraInputExperience(options, resolve, reject) {
		const input = this._createFileInput("_capacitor-camera-input-takephoto");
		const cleanup = () => {
			var _a;
			(_a = input.parentNode) === null || _a === void 0 || _a.removeChild(input);
		};
		input.onchange = async (_e) => {
			var _a;
			if (!this._validateFileInput(input, reject, cleanup)) return;
			const file = input.files[0];
			resolve(await this._buildPhotoMediaResult(file, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false));
			cleanup();
		};
		input.oncancel = () => {
			reject(new CapacitorException("User cancelled photos app"));
			cleanup();
		};
		input.accept = "image/*";
		if (options.cameraDirection === CameraDirection.Front) input.capture = "user";
		else input.capture = "environment";
		input.click();
	}
	galleryInputExperience(options, resolve, reject) {
		var _a, _b;
		const input = this._createFileInput("_capacitor-camera-input-gallery");
		input.multiple = (_a = options.allowMultipleSelection) !== null && _a !== void 0 ? _a : false;
		const cleanup = () => {
			var _a;
			(_a = input.parentNode) === null || _a === void 0 || _a.removeChild(input);
		};
		input.onchange = async (_e) => {
			var _a;
			if (!this._validateFileInput(input, reject, cleanup)) return;
			const results = [];
			for (let i = 0; i < input.files.length; i++) {
				const file = input.files[i];
				if (file.type.startsWith("image/")) results.push(await this._buildPhotoMediaResult(file, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false));
				else if (file.type.startsWith("video/")) {
					const format = this._getFileFormat(file);
					let thumbnail;
					let resolution;
					let duration;
					try {
						const videoInfo = await this._getVideoMetadata(file);
						thumbnail = videoInfo.thumbnail;
						if (options.includeMetadata) {
							resolution = videoInfo.resolution;
							duration = videoInfo.duration;
						}
					} catch (e) {
						console.warn("Failed to get video metadata:", e);
					}
					const result = {
						type: MediaType.Video,
						thumbnail,
						webPath: URL.createObjectURL(file),
						saved: false
					};
					if (options.includeMetadata) result.metadata = {
						format,
						resolution,
						size: file.size,
						creationDate: new Date(file.lastModified).toISOString(),
						duration
					};
					results.push(result);
				}
			}
			resolve({ results });
			cleanup();
		};
		input.oncancel = () => {
			reject(new CapacitorException("User cancelled photos app"));
			cleanup();
		};
		const mediaType = (_b = options.mediaType) !== null && _b !== void 0 ? _b : MediaTypeSelection.Photo;
		if (mediaType === MediaTypeSelection.Photo) input.accept = "image/*";
		else if (mediaType === MediaTypeSelection.Video) input.accept = "video/*";
		else input.accept = "image/*,video/*";
		input.click();
	}
	_getFileFormat(file) {
		if (file.type === "image/png") return "png";
		else if (file.type === "image/gif") return "gif";
		else if (file.type.startsWith("video/")) return file.type.split("/")[1];
		else if (file.type.startsWith("image/")) return "jpeg";
		return file.type.split("/")[1] || "jpeg";
	}
	async _buildPhotoMediaResult(file, includeMetadata) {
		const format = this._getFileFormat(file);
		const thumbnail = await this._getBase64FromFile(file);
		const result = {
			type: MediaType.Photo,
			thumbnail,
			webPath: URL.createObjectURL(file),
			saved: false
		};
		if (includeMetadata) result.metadata = {
			format,
			resolution: await this._getImageResolution(file),
			size: file.size,
			creationDate: "lastModified" in file ? new Date(file.lastModified).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
		};
		return result;
	}
	_validateFileInput(input, reject, cleanup) {
		if (!input.files || input.files.length === 0) {
			reject(new CapacitorException(input.multiple ? "No files selected" : "No file selected"));
			cleanup();
			return false;
		}
		return true;
	}
	async _setupPWACameraModal(cameraDirection, onPhotoCallback, fallbackCallback, resolve, reject) {
		if (customElements.get("pwa-camera-modal")) {
			const cameraModal = document.createElement("pwa-camera-modal");
			cameraModal.facingMode = cameraDirection === CameraDirection.Front ? "user" : "environment";
			document.body.appendChild(cameraModal);
			try {
				await cameraModal.componentOnReady();
				cameraModal.addEventListener("onPhoto", async (e) => {
					const photo = e.detail;
					if (photo === null) reject(new CapacitorException("User cancelled photos app"));
					else if (photo instanceof Error) reject(photo);
					else resolve(await onPhotoCallback(photo));
					cameraModal.dismiss();
					document.body.removeChild(cameraModal);
				});
				cameraModal.present();
			} catch (e) {
				fallbackCallback();
			}
		} else {
			console.error(`Unable to load PWA Element 'pwa-camera-modal'. See the docs: https://capacitorjs.com/docs/web/pwa-elements.`);
			fallbackCallback();
		}
	}
	_createFileInput(id) {
		let input = document.querySelector(`#${id}`);
		if (!input) {
			input = document.createElement("input");
			input.id = id;
			input.type = "file";
			input.hidden = true;
			document.body.appendChild(input);
		}
		return input;
	}
	async _getImageResolution(image) {
		try {
			const bitmap = await createImageBitmap(image);
			const resolution = `${bitmap.width}x${bitmap.height}`;
			bitmap.close();
			return resolution;
		} catch (e) {
			console.warn("Failed to get image resolution:", e);
			return;
		}
	}
	_getBase64FromFile(file) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onloadend = () => {
				const base64 = reader.result.split(",")[1];
				resolve(base64);
			};
			reader.onerror = (e) => {
				reject(e);
			};
			reader.readAsDataURL(file);
		});
	}
	_getVideoMetadata(videoFile) {
		return new Promise((resolve) => {
			const video = document.createElement("video");
			video.preload = "metadata";
			video.muted = true;
			video.onloadedmetadata = () => {
				video.currentTime = Math.min(1, video.duration * .1);
			};
			video.onseeked = () => {
				const result = {
					resolution: `${video.videoWidth}x${video.videoHeight}`,
					duration: video.duration
				};
				try {
					const canvas = document.createElement("canvas");
					canvas.width = video.videoWidth;
					canvas.height = video.videoHeight;
					const ctx = canvas.getContext("2d");
					if (ctx) {
						ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
						result.thumbnail = canvas.toDataURL("image/jpeg", .8).split(",")[1];
					}
				} catch (e) {
					console.warn("Failed to generate video thumbnail:", e);
				}
				URL.revokeObjectURL(video.src);
				resolve(result);
			};
			video.onerror = () => {
				URL.revokeObjectURL(video.src);
				resolve({});
			};
			video.src = URL.createObjectURL(videoFile);
		});
	}
	async checkPermissions() {
		if (typeof navigator === "undefined" || !navigator.permissions) throw this.unavailable("Permissions API not available in this browser");
		try {
			return {
				camera: (await window.navigator.permissions.query({ name: "camera" })).state,
				photos: "granted"
			};
		} catch (_a) {
			throw this.unavailable("Camera permissions are not available in this browser");
		}
	}
	async requestPermissions() {
		throw this.unimplemented("Not implemented on web.");
	}
	async pickLimitedLibraryPhotos() {
		throw this.unavailable("Not implemented on web.");
	}
	async getLimitedLibraryPhotos() {
		throw this.unavailable("Not implemented on web.");
	}
};
new CameraWeb();
//#endregion
//#region node_modules/@capacitor/camera/dist/esm/index.js
var Camera = registerPlugin("Camera", { web: () => new CameraWeb() });
//#endregion
//#region node_modules/@panzoom/panzoom/dist/panzoom.es.js
/**
* Panzoom 4.6.2 for panning and zooming elements using CSS transforms
* Copyright Timmy Willison and other contributors
* https://github.com/timmywil/panzoom/blob/main/MIT-License.txt
*/
if (typeof window !== "undefined") {
	if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
	if (typeof window.CustomEvent !== "function") window.CustomEvent = function CustomEvent(event, params) {
		params = params || {
			bubbles: false,
			cancelable: false,
			detail: null
		};
		var evt = document.createEvent("CustomEvent");
		evt.initCustomEvent(event, params.bubbles, params.cancelable, params.detail);
		return evt;
	};
}
var isIE = typeof document !== "undefined" && !!document.documentMode;
/**
* Lazy creation of a CSS style declaration
*/
var divStyle;
function createStyle() {
	if (divStyle) return divStyle;
	return divStyle = document.createElement("div").style;
}
/**
* Proper prefixing for cross-browser compatibility
*/
var prefixes = [
	"webkit",
	"moz",
	"ms"
];
var prefixCache = {};
function getPrefixedName(name) {
	if (prefixCache[name]) return prefixCache[name];
	const divStyle = createStyle();
	if (name in divStyle) return prefixCache[name] = name;
	const capName = name[0].toUpperCase() + name.slice(1);
	let i = prefixes.length;
	while (i--) {
		const prefixedName = `${prefixes[i]}${capName}`;
		if (prefixedName in divStyle) return prefixCache[name] = prefixedName;
	}
}
/**
* Gets a style value expected to be a number
*/
function getCSSNum(name, style) {
	return parseFloat(style[getPrefixedName(name)]) || 0;
}
function getBoxStyle(elem, name, style = window.getComputedStyle(elem)) {
	const suffix = name === "border" ? "Width" : "";
	return {
		left: getCSSNum(`${name}Left${suffix}`, style),
		right: getCSSNum(`${name}Right${suffix}`, style),
		top: getCSSNum(`${name}Top${suffix}`, style),
		bottom: getCSSNum(`${name}Bottom${suffix}`, style)
	};
}
/**
* Set a style using the properly prefixed name
*/
function setStyle(elem, name, value) {
	elem.style[getPrefixedName(name)] = value;
}
/**
* Constructs the transition from panzoom options
* and takes care of prefixing the transition and transform
*/
function setTransition(elem, options) {
	setStyle(elem, "transition", `${getPrefixedName("transform")} ${options.duration}ms ${options.easing}`);
}
/**
* Set the transform using the proper prefix
*
* Override the transform setter.
* This is exposed mostly so the user could
* set other parts of a transform
* aside from scale and translate.
* Default is defined in src/css.ts.
*
* ```js
* // This example always sets a rotation
* // when setting the scale and translation
* const panzoom = Panzoom(elem, {
*   setTransform: (elem, { scale, x, y }) => {
*     panzoom.setStyle('transform', `rotate(0.5turn) scale(${scale}) translate(${x}px, ${y}px)`)
*   }
* })
* ```
*/
function setTransform(elem, { x, y, scale, isSVG }, _options) {
	setStyle(elem, "transform", `scale(${scale}) translate(${x}px, ${y}px)`);
	if (isSVG && isIE) {
		const matrixValue = window.getComputedStyle(elem).getPropertyValue("transform");
		elem.setAttribute("transform", matrixValue);
	}
}
/**
* Dimensions used in containment and focal point zooming
*/
function getDimensions(elem) {
	let parent = elem.parentNode;
	if (!parent || parent.nodeType !== 1) parent = document.documentElement;
	const style = window.getComputedStyle(elem);
	const parentStyle = window.getComputedStyle(parent);
	const rectElem = elem.getBoundingClientRect();
	const rectParent = parent.getBoundingClientRect();
	return {
		elem: {
			style,
			width: rectElem.width,
			height: rectElem.height,
			top: rectElem.top,
			bottom: rectElem.bottom,
			left: rectElem.left,
			right: rectElem.right,
			margin: getBoxStyle(elem, "margin", style),
			border: getBoxStyle(elem, "border", style)
		},
		parent: {
			style: parentStyle,
			width: rectParent.width,
			height: rectParent.height,
			top: rectParent.top,
			bottom: rectParent.bottom,
			left: rectParent.left,
			right: rectParent.right,
			padding: getBoxStyle(parent, "padding", parentStyle),
			border: getBoxStyle(parent, "border", parentStyle)
		}
	};
}
var events = {
	down: "mousedown",
	move: "mousemove",
	up: "mouseup mouseleave"
};
if (typeof window !== "undefined") {
	if (typeof window.PointerEvent === "function") events = {
		down: "pointerdown",
		move: "pointermove",
		up: "pointerup pointerleave pointercancel"
	};
	else if (typeof window.TouchEvent === "function") events = {
		down: "touchstart",
		move: "touchmove",
		up: "touchend touchcancel"
	};
}
function onPointer(event, elem, handler, eventOpts) {
	events[event].split(" ").forEach((name) => {
		elem.addEventListener(name, handler, eventOpts);
	});
}
function destroyPointer(event, elem, handler) {
	events[event].split(" ").forEach((name) => {
		elem.removeEventListener(name, handler);
	});
}
/**
* Utilites for working with multiple pointer events
*/
function findEventIndex(pointers, event) {
	let i = pointers.length;
	while (i--) if (pointers[i].pointerId === event.pointerId) return i;
	return -1;
}
function addPointer(pointers, event) {
	let i;
	if (event.touches) {
		i = 0;
		for (const touch of event.touches) {
			touch.pointerId = i++;
			addPointer(pointers, touch);
		}
		return;
	}
	i = findEventIndex(pointers, event);
	if (i > -1) pointers.splice(i, 1);
	pointers.push(event);
}
function removePointer(pointers, event) {
	if (event.touches) {
		while (pointers.length) pointers.pop();
		return;
	}
	const i = findEventIndex(pointers, event);
	if (i > -1) pointers.splice(i, 1);
}
/**
* Calculates a center point between
* the given pointer events, for panning
* with multiple pointers.
*/
function getMiddle(pointers) {
	pointers = pointers.slice(0);
	let event1 = pointers.pop();
	let event2;
	while (event2 = pointers.pop()) event1 = {
		clientX: (event2.clientX - event1.clientX) / 2 + event1.clientX,
		clientY: (event2.clientY - event1.clientY) / 2 + event1.clientY
	};
	return event1;
}
/**
* Calculates the distance between two points
* for pinch zooming.
* Limits to the first 2
*/
function getDistance(pointers) {
	if (pointers.length < 2) return 0;
	const event1 = pointers[0];
	const event2 = pointers[1];
	return Math.sqrt(Math.pow(Math.abs(event2.clientX - event1.clientX), 2) + Math.pow(Math.abs(event2.clientY - event1.clientY), 2));
}
/**
* Determine if an element is attached to the DOM
* Panzoom requires this so events work properly
*/
function isAttached(node) {
	let currentNode = node;
	while (currentNode && currentNode.parentNode) {
		if (currentNode.parentNode === document) return true;
		currentNode = currentNode.parentNode instanceof ShadowRoot ? currentNode.parentNode.host : currentNode.parentNode;
	}
	return false;
}
function getClass(elem) {
	return (elem.getAttribute("class") || "").trim();
}
function hasClass(elem, className) {
	return elem.nodeType === 1 && ` ${getClass(elem)} `.indexOf(` ${className} `) > -1;
}
function isExcluded(elem, options) {
	for (let cur = elem; cur != null; cur = cur.parentNode) if (hasClass(cur, options.excludeClass) || options.exclude.indexOf(cur) > -1) return true;
	return false;
}
/**
* Determine if an element is SVG by checking the namespace
* Exception: the <svg> element itself should be treated like HTML
*/
var rsvg = /^http:[\w\.\/]+svg$/;
function isSVGElement(elem) {
	return rsvg.test(elem.namespaceURI) && elem.nodeName.toLowerCase() !== "svg";
}
function shallowClone(obj) {
	const clone = {};
	for (const key in obj) if (obj.hasOwnProperty(key)) clone[key] = obj[key];
	return clone;
}
/**
* Panzoom for panning and zooming elements using CSS transforms
* https://github.com/timmywil/panzoom
*
* Copyright Timmy Willison and other contributors
* Released under the MIT license
* https://github.com/timmywil/panzoom/blob/main/MIT-License.txt
*
*/
var defaultOptions = {
	animate: false,
	canvas: false,
	cursor: "move",
	disablePan: false,
	disableZoom: false,
	disableXAxis: false,
	disableYAxis: false,
	duration: 200,
	easing: "ease-in-out",
	exclude: [],
	excludeClass: "panzoom-exclude",
	handleStartEvent: (e) => {
		e.preventDefault();
		e.stopPropagation();
	},
	maxScale: 4,
	minScale: .125,
	overflow: "hidden",
	panOnlyWhenZoomed: false,
	pinchAndPan: false,
	relative: false,
	setTransform,
	startX: 0,
	startY: 0,
	startScale: 1,
	step: .3,
	touchAction: "none"
};
function Panzoom(elem, options) {
	if (!elem) throw new Error("Panzoom requires an element as an argument");
	if (elem.nodeType !== 1) throw new Error("Panzoom requires an element with a nodeType of 1");
	if (!isAttached(elem)) throw new Error("Panzoom should be called on elements that have been attached to the DOM");
	options = {
		...defaultOptions,
		...options
	};
	const isSVG = isSVGElement(elem);
	const parent = elem.parentNode;
	parent.style.overflow = options.overflow;
	parent.style.userSelect = "none";
	parent.style.touchAction = options.touchAction;
	(options.canvas ? parent : elem).style.cursor = options.cursor;
	elem.style.userSelect = "none";
	elem.style.touchAction = options.touchAction;
	setStyle(elem, "transformOrigin", typeof options.origin === "string" ? options.origin : isSVG ? "0 0" : "50% 50%");
	function resetStyle() {
		parent.style.overflow = "";
		parent.style.userSelect = "";
		parent.style.touchAction = "";
		parent.style.cursor = "";
		elem.style.cursor = "";
		elem.style.userSelect = "";
		elem.style.touchAction = "";
		setStyle(elem, "transformOrigin", "");
	}
	function setOptions(opts = {}) {
		for (const key in opts) if (opts.hasOwnProperty(key)) options[key] = opts[key];
		if (opts.hasOwnProperty("cursor") || opts.hasOwnProperty("canvas")) {
			parent.style.cursor = elem.style.cursor = "";
			(options.canvas ? parent : elem).style.cursor = options.cursor;
		}
		if (opts.hasOwnProperty("overflow")) parent.style.overflow = opts.overflow;
		if (opts.hasOwnProperty("touchAction")) {
			parent.style.touchAction = opts.touchAction;
			elem.style.touchAction = opts.touchAction;
		}
	}
	let x = 0;
	let y = 0;
	let scale = 1;
	let isPanning = false;
	zoom(options.startScale, {
		animate: false,
		force: true
	});
	setTimeout(() => {
		pan(options.startX, options.startY, {
			animate: false,
			force: true
		});
	});
	function trigger(eventName, detail, opts) {
		if (opts.silent) return;
		const event = new CustomEvent(eventName, { detail });
		elem.dispatchEvent(event);
	}
	function setTransformWithEvent(eventName, opts, originalEvent) {
		const value = {
			x,
			y,
			scale,
			isSVG,
			originalEvent
		};
		requestAnimationFrame(() => {
			if (typeof opts.animate === "boolean") if (opts.animate) setTransition(elem, opts);
			else setStyle(elem, "transition", "none");
			opts.setTransform(elem, value, opts);
			trigger(eventName, value, opts);
			trigger("panzoomchange", value, opts);
		});
		return value;
	}
	function constrainXY(toX, toY, toScale, panOptions) {
		const opts = {
			...options,
			...panOptions
		};
		const result = {
			x,
			y,
			opts
		};
		if (!panOptions?.force && (opts.disablePan || opts.panOnlyWhenZoomed && scale === opts.startScale)) return result;
		toX = parseFloat(toX);
		toY = parseFloat(toY);
		if (!opts.disableXAxis) result.x = (opts.relative ? x : 0) + toX;
		if (!opts.disableYAxis) result.y = (opts.relative ? y : 0) + toY;
		if (opts.contain) {
			const dims = getDimensions(elem);
			const realWidth = dims.elem.width / scale;
			const realHeight = dims.elem.height / scale;
			const scaledWidth = realWidth * toScale;
			const scaledHeight = realHeight * toScale;
			const diffHorizontal = (scaledWidth - realWidth) / 2;
			const diffVertical = (scaledHeight - realHeight) / 2;
			if (opts.contain === "inside") {
				const minX = (-dims.elem.margin.left - dims.parent.padding.left + diffHorizontal) / toScale;
				const maxX = (dims.parent.width - scaledWidth - dims.parent.padding.left - dims.elem.margin.left - dims.parent.border.left - dims.parent.border.right + diffHorizontal) / toScale;
				result.x = Math.max(Math.min(result.x, maxX), minX);
				const minY = (-dims.elem.margin.top - dims.parent.padding.top + diffVertical) / toScale;
				const maxY = (dims.parent.height - scaledHeight - dims.parent.padding.top - dims.elem.margin.top - dims.parent.border.top - dims.parent.border.bottom + diffVertical) / toScale;
				result.y = Math.max(Math.min(result.y, maxY), minY);
			} else if (opts.contain === "outside") {
				const minX = (-(scaledWidth - dims.parent.width) - dims.parent.padding.left - dims.parent.border.left - dims.parent.border.right + diffHorizontal) / toScale;
				const maxX = (diffHorizontal - dims.parent.padding.left) / toScale;
				result.x = Math.max(Math.min(result.x, maxX), minX);
				const minY = (-(scaledHeight - dims.parent.height) - dims.parent.padding.top - dims.parent.border.top - dims.parent.border.bottom + diffVertical) / toScale;
				const maxY = (diffVertical - dims.parent.padding.top) / toScale;
				result.y = Math.max(Math.min(result.y, maxY), minY);
			}
		}
		if (opts.roundPixels) {
			result.x = Math.round(result.x);
			result.y = Math.round(result.y);
		}
		return result;
	}
	function constrainScale(toScale, zoomOptions) {
		const opts = {
			...options,
			...zoomOptions
		};
		const result = {
			scale,
			opts
		};
		if (!zoomOptions?.force && opts.disableZoom) return result;
		let minScale = options.minScale;
		let maxScale = options.maxScale;
		if (opts.contain) {
			const dims = getDimensions(elem);
			const elemWidth = dims.elem.width / scale;
			const elemHeight = dims.elem.height / scale;
			if (elemWidth > 1 && elemHeight > 1) {
				const parentWidth = dims.parent.width - dims.parent.border.left - dims.parent.border.right;
				const parentHeight = dims.parent.height - dims.parent.border.top - dims.parent.border.bottom;
				const elemScaledWidth = parentWidth / elemWidth;
				const elemScaledHeight = parentHeight / elemHeight;
				if (options.contain === "inside") maxScale = Math.min(maxScale, elemScaledWidth, elemScaledHeight);
				else if (options.contain === "outside") minScale = Math.max(minScale, elemScaledWidth, elemScaledHeight);
			}
		}
		result.scale = Math.min(Math.max(toScale, minScale), maxScale);
		return result;
	}
	function pan(toX, toY, panOptions, originalEvent) {
		const result = constrainXY(toX, toY, scale, panOptions);
		if (x !== result.x || y !== result.y) {
			x = result.x;
			y = result.y;
			return setTransformWithEvent("panzoompan", result.opts, originalEvent);
		}
		return {
			x,
			y,
			scale,
			isSVG,
			originalEvent
		};
	}
	function zoom(toScale, zoomOptions, originalEvent) {
		const result = constrainScale(toScale, zoomOptions);
		const opts = result.opts;
		if (!zoomOptions?.force && opts.disableZoom) return;
		toScale = result.scale;
		let toX = x;
		let toY = y;
		if (opts.focal) {
			const focal = opts.focal;
			toX = (focal.x / toScale - focal.x / scale + x * toScale) / toScale;
			toY = (focal.y / toScale - focal.y / scale + y * toScale) / toScale;
		}
		const panResult = constrainXY(toX, toY, toScale, {
			relative: false,
			force: true
		});
		x = panResult.x;
		y = panResult.y;
		scale = toScale;
		return setTransformWithEvent("panzoomzoom", opts, originalEvent);
	}
	function zoomInOut(isIn, zoomOptions) {
		const opts = {
			...options,
			animate: true,
			...zoomOptions
		};
		return zoom(scale * Math.exp((isIn ? 1 : -1) * opts.step), opts);
	}
	function zoomIn(zoomOptions) {
		return zoomInOut(true, zoomOptions);
	}
	function zoomOut(zoomOptions) {
		return zoomInOut(false, zoomOptions);
	}
	function zoomToPoint(toScale, point, zoomOptions, originalEvent) {
		const dims = getDimensions(elem);
		const effectiveArea = {
			width: dims.parent.width - dims.parent.padding.left - dims.parent.padding.right - dims.parent.border.left - dims.parent.border.right,
			height: dims.parent.height - dims.parent.padding.top - dims.parent.padding.bottom - dims.parent.border.top - dims.parent.border.bottom
		};
		let clientX = point.clientX - dims.parent.left - dims.parent.padding.left - dims.parent.border.left - dims.elem.margin.left;
		let clientY = point.clientY - dims.parent.top - dims.parent.padding.top - dims.parent.border.top - dims.elem.margin.top;
		if (!isSVG) {
			clientX -= dims.elem.width / scale / 2;
			clientY -= dims.elem.height / scale / 2;
		}
		const focal = {
			x: clientX / effectiveArea.width * (effectiveArea.width * toScale),
			y: clientY / effectiveArea.height * (effectiveArea.height * toScale)
		};
		return zoom(toScale, {
			...zoomOptions,
			animate: false,
			focal
		}, originalEvent);
	}
	function zoomWithWheel(event, zoomOptions) {
		event.preventDefault();
		const opts = {
			...options,
			...zoomOptions,
			animate: false
		};
		const wheel = (event.deltaY === 0 && event.deltaX ? event.deltaX : event.deltaY) < 0 ? 1 : -1;
		const toScale = constrainScale(scale * Math.exp(wheel * opts.step / 3), opts).scale;
		return zoomToPoint(toScale, event, opts, event);
	}
	function reset(resetOptions) {
		const opts = {
			...options,
			animate: true,
			force: true,
			...resetOptions
		};
		scale = constrainScale(opts.startScale, opts).scale;
		const panResult = constrainXY(opts.startX, opts.startY, scale, opts);
		x = panResult.x;
		y = panResult.y;
		return setTransformWithEvent("panzoomreset", opts);
	}
	let origX;
	let origY;
	let startClientX;
	let startClientY;
	let startScale;
	let startDistance;
	const pointers = [];
	function handleDown(event) {
		if (isExcluded(event.target, options)) return;
		addPointer(pointers, event);
		isPanning = true;
		options.handleStartEvent(event);
		origX = x;
		origY = y;
		trigger("panzoomstart", {
			x,
			y,
			scale,
			isSVG,
			originalEvent: event
		}, options);
		const point = getMiddle(pointers);
		startClientX = point.clientX;
		startClientY = point.clientY;
		startScale = scale;
		startDistance = getDistance(pointers);
	}
	function handleMove(event) {
		if (!isPanning || origX === void 0 || origY === void 0 || startClientX === void 0 || startClientY === void 0) return;
		addPointer(pointers, event);
		const current = getMiddle(pointers);
		const hasMultiple = pointers.length > 1;
		let toScale = scale;
		if (hasMultiple) {
			if (startDistance === 0) startDistance = getDistance(pointers);
			toScale = constrainScale((getDistance(pointers) - startDistance) * options.step / 80 + startScale).scale;
			zoomToPoint(toScale, current, { animate: false }, event);
		}
		if (!hasMultiple || options.pinchAndPan) pan(origX + (current.clientX - startClientX) / toScale, origY + (current.clientY - startClientY) / toScale, { animate: false }, event);
	}
	function handleUp(event) {
		if (pointers.length === 1) trigger("panzoomend", {
			x,
			y,
			scale,
			isSVG,
			originalEvent: event
		}, options);
		removePointer(pointers, event);
		if (!isPanning) return;
		isPanning = false;
		origX = origY = startClientX = startClientY = void 0;
	}
	let bound = false;
	function bind() {
		if (bound) return;
		bound = true;
		onPointer("down", options.canvas ? parent : elem, handleDown);
		onPointer("move", document, handleMove, { passive: true });
		onPointer("up", document, handleUp, { passive: true });
	}
	function destroy() {
		bound = false;
		destroyPointer("down", options.canvas ? parent : elem, handleDown);
		destroyPointer("move", document, handleMove);
		destroyPointer("up", document, handleUp);
	}
	if (!options.noBind) bind();
	return {
		bind,
		destroy,
		eventNames: events,
		getPan: () => ({
			x,
			y
		}),
		getScale: () => scale,
		getOptions: () => shallowClone(options),
		handleDown,
		handleMove,
		handleUp,
		pan,
		reset,
		resetStyle,
		setOptions,
		setStyle: (name, value) => setStyle(elem, name, value),
		zoom,
		zoomIn,
		zoomOut,
		zoomToPoint,
		zoomWithWheel
	};
}
Panzoom.defaultOptions = defaultOptions;
//#endregion
//#region js/ocr-suggest.js
var COMMON_TLDS = [
	"com",
	"org",
	"net",
	"io",
	"de",
	"at",
	"ch",
	"uk",
	"co",
	"app",
	"ai",
	"me",
	"fr",
	"it",
	"es",
	"ru",
	"cn",
	"jp"
];
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var URL_RE = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/i;
var STRONG_PASS_RE = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[\d!@#$%^&*\-_+=]).{6,}$/;
var PIN_RE = /^\d{4,10}$/;
function suggestFields(words) {
	const texts = words.map((w) => w.text.trim()).filter((t) => t.length > 0);
	const lowerFull = texts.join(" ").toLowerCase();
	let title = "";
	let username = "";
	let password = "";
	const hashtagCandidates = /* @__PURE__ */ new Set();
	let category = "other";
	const healthKeywords = [
		"insurance",
		"health",
		"krankenkasse",
		"arzt",
		"doctor",
		"medical",
		"prescription",
		"aok",
		"barmer",
		"tk",
		"techniker",
		"hallesche",
		"allianz",
		"bupa",
		"patient",
		"dentist",
		"krankenversicherung",
		"versichert",
		"hospital",
		"care",
		"clinic"
	];
	const wifiKeywords = [
		"wifi",
		"wlan",
		"router",
		"fritz",
		"ssid",
		"wpa",
		"wpa2",
		"wpa3",
		"security key",
		"network name",
		"speedport",
		"passphrase",
		"schlüssel"
	];
	const financeKeywords = [
		"bank",
		"credit",
		"card",
		"iban",
		"swift",
		"bic",
		"visa",
		"mastercard",
		"sparkasse",
		"deutsche bank",
		"commerzbank",
		"n26",
		"revolut",
		"payment",
		"account",
		"geld",
		"billing",
		"invoice",
		"konto",
		"depot"
	];
	const techKeywords = [
		"google",
		"gmail",
		"amazon",
		"github",
		"microsoft",
		"apple",
		"icloud",
		"netflix",
		"spotify",
		"instagram",
		"facebook",
		"login",
		"account",
		"steam",
		"playstation",
		"xbox",
		"discord"
	];
	if (healthKeywords.some((kw) => lowerFull.includes(kw))) {
		category = "health";
		hashtagCandidates.add("health");
		hashtagCandidates.add("insurance");
		hashtagCandidates.add("medical");
		hashtagCandidates.add("personal");
		hashtagCandidates.add("important");
	} else if (wifiKeywords.some((kw) => lowerFull.includes(kw))) {
		category = "wifi";
		hashtagCandidates.add("wifi");
		hashtagCandidates.add("router");
		hashtagCandidates.add("network");
		hashtagCandidates.add("wlan");
		hashtagCandidates.add("internet");
		hashtagCandidates.add("credentials");
	} else if (financeKeywords.some((kw) => lowerFull.includes(kw))) {
		category = "finance";
		hashtagCandidates.add("finance");
		hashtagCandidates.add("banking");
		hashtagCandidates.add("bank");
		hashtagCandidates.add("credit-card");
		hashtagCandidates.add("payment");
		hashtagCandidates.add("secure");
	} else if (techKeywords.some((kw) => lowerFull.includes(kw))) {
		category = "tech";
		hashtagCandidates.add("tech");
		hashtagCandidates.add("login");
		hashtagCandidates.add("account");
		hashtagCandidates.add("auth");
		hashtagCandidates.add("credentials");
	}
	if (category === "health") {
		const matched = [
			"aok",
			"barmer",
			"techniker krankenkasse",
			"tk",
			"hallesche",
			"allianz",
			"bupa",
			"dak",
			"ikm",
			"huk-coburg",
			"signal iduna"
		].find((name) => lowerFull.includes(name));
		if (matched) title = matched.toUpperCase() + " Health Insurance";
		else title = "Health Insurance";
	} else if (category === "wifi") {
		const matched = [
			"fritz!box",
			"fritzbox",
			"speedport",
			"tp-link",
			"netgear",
			"asus",
			"linksys"
		].find((name) => lowerFull.includes(name));
		if (matched) title = matched.toUpperCase() + " WiFi";
		else title = "Home WiFi";
	} else if (category === "finance") {
		const matched = [
			"sparkasse",
			"deutsche bank",
			"commerzbank",
			"n26",
			"revolut",
			"paypal",
			"barclays",
			"chase",
			"hsbc",
			"visa",
			"mastercard"
		].find((name) => lowerFull.includes(name));
		if (matched) title = matched.charAt(0).toUpperCase() + matched.slice(1) + " Bank";
		else title = "Bank Account";
	} else if (category === "tech") {
		const matched = [
			"google",
			"amazon",
			"github",
			"microsoft",
			"apple",
			"icloud",
			"netflix",
			"spotify",
			"instagram",
			"facebook",
			"steam",
			"playstation",
			"xbox",
			"discord"
		].find((name) => lowerFull.includes(name));
		if (matched) title = matched.charAt(0).toUpperCase() + matched.slice(1);
		else title = "Online Account";
	}
	if (!title) for (const t of texts) {
		const lower = t.toLowerCase();
		if (URL_RE.test(t) || COMMON_TLDS.some((tld) => lower.endsWith("." + tld))) {
			title = t.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
			break;
		}
	}
	if (!title && texts.length > 0) {
		const candidate = texts.find((t) => /^[A-Z][a-z]/.test(t) && t.length > 3 && !/\s/.test(t));
		title = candidate ? candidate : "Document Import";
	}
	if (category === "wifi") {
		for (let i = 0; i < texts.length; i++) {
			const wLower = texts[i].toLowerCase();
			if (wLower.includes("ssid") || wLower.includes("network name") || wLower.includes("name:")) {
				for (let j = 1; j <= 3; j++) {
					const nextWord = texts[i + j];
					if (nextWord && !nextWord.includes(":") && !nextWord.includes("=")) {
						username = nextWord;
						break;
					}
				}
				if (username) break;
			}
		}
		for (let i = 0; i < texts.length; i++) {
			const wLower = texts[i].toLowerCase();
			if (wLower.includes("wpa") || wLower.includes("key") || wLower.includes("schlüssel") || wLower.includes("password") || wLower.includes("passphrase") || wLower.includes("code")) {
				for (let j = 1; j <= 3; j++) {
					const nextWord = texts[i + j];
					if (nextWord && nextWord.length >= 6) {
						password = nextWord;
						break;
					}
				}
				if (password) break;
			}
		}
	}
	if (category === "health") for (let i = 0; i < texts.length; i++) {
		const wLower = texts[i].toLowerCase();
		if (wLower.includes("number") || wLower.includes("id") || wLower.includes("nr") || wLower.includes("policy") || wLower.includes("versicherten")) {
			for (let j = 1; j <= 3; j++) {
				const nextWord = texts[i + j];
				if (nextWord && /^\d+$/.test(nextWord) && nextWord.length >= 6) {
					username = nextWord;
					break;
				}
			}
			if (username) break;
		}
	}
	if (!username) {
		for (const t of texts) if (EMAIL_RE.test(t)) {
			username = t;
			break;
		}
	}
	if (!password) {
		for (const t of texts) if (t !== title && t !== username) {
			if (STRONG_PASS_RE.test(t) || PIN_RE.test(t)) {
				password = t;
				break;
			}
		}
	}
	const stopWords = new Set([
		"the",
		"and",
		"or",
		"in",
		"on",
		"at",
		"to",
		"a",
		"an",
		"is",
		"it",
		"of",
		"for",
		"with",
		"from",
		"by",
		"your",
		"this",
		"that",
		"with",
		"me",
		"my"
	]);
	for (const t of texts) {
		if (t === title || t === username || t === password) continue;
		if (t.length < 3 || t.length > 15) continue;
		if (/[^a-zA-ZÀ-ÿ]/.test(t)) continue;
		if (stopWords.has(t.toLowerCase())) continue;
		hashtagCandidates.add(t.toLowerCase());
		if (hashtagCandidates.size >= 10) break;
	}
	const categoryFallbacks = {
		health: [
			"health",
			"insurance",
			"medical",
			"doc",
			"personal",
			"family",
			"card",
			"id",
			"private",
			"records"
		],
		wifi: [
			"wifi",
			"network",
			"router",
			"wlan",
			"internet",
			"connection",
			"setup",
			"access",
			"home",
			"credentials"
		],
		finance: [
			"finance",
			"banking",
			"bank",
			"credit",
			"payment",
			"card",
			"secure",
			"account",
			"statement",
			"billing"
		],
		tech: [
			"tech",
			"account",
			"login",
			"security",
			"auth",
			"credentials",
			"online",
			"profile",
			"saved",
			"passwords"
		],
		other: [
			"import",
			"vault",
			"credentials",
			"personal",
			"private",
			"document",
			"scan",
			"ocr",
			"security",
			"file"
		]
	};
	const fallbackList = categoryFallbacks[category] || categoryFallbacks["other"];
	for (const tag of fallbackList) {
		if (hashtagCandidates.size >= 10) break;
		hashtagCandidates.add(tag);
	}
	return {
		title,
		username,
		password,
		hashtags: Array.from(hashtagCandidates).slice(0, 10)
	};
}
//#endregion
//#region js/images.js
var IMAGE_DIR = "vault_images";
/** Ensure the images directory exists */
async function ensureDir() {
	try {
		await Filesystem.mkdir({
			path: IMAGE_DIR,
			directory: Directory.Data,
			recursive: true
		});
	} catch (e) {}
}
/**
* Compresses an image File/Blob to JPEG, targeting ≤3MB.
* Returns a base64 JPEG string.
*/
async function compressImage(fileOrBlob) {
	const MAX_BYTES = 3 * 1024 * 1024;
	const MAX_DIM = 2e3;
	const bitmap = await createImageBitmap(fileOrBlob);
	let { width: w, height: h } = bitmap;
	const ratio = Math.min(MAX_DIM / w, MAX_DIM / h, 1);
	w = Math.round(w * ratio);
	h = Math.round(h * ratio);
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
	bitmap.close();
	const getCanvasBlob = (q) => new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", q));
	let quality = .85;
	let blob;
	for (let attempt = 0; attempt < 6; attempt++) {
		blob = await getCanvasBlob(quality);
		if (blob.size <= MAX_BYTES) break;
		quality *= .75;
	}
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result.split(",")[1]);
		reader.onerror = reject;
		reader.readAsDataURL(blob);
	});
}
/**
* Saves an image for a given entry ID, encrypted.
* @param {string} entryId
* @param {File|Blob} imageFile
* @returns {Promise<void>}
*/
async function saveEntryImage(entryId, imageFile, masterPassword) {
	await ensureDir();
	const encrypted = await encryptData(await compressImage(imageFile), masterPassword);
	await Filesystem.writeFile({
		path: `${IMAGE_DIR}/${entryId}.vault.img`,
		data: encrypted,
		directory: Directory.Data,
		encoding: Encoding.UTF8
	});
}
/**
* Loads and decrypts an entry's image.
* @returns {Promise<string|null>} A data URL ("data:image/jpeg;base64,...") or null if not found.
*/
async function loadEntryImage(entryId, masterPassword) {
	try {
		return `data:image/jpeg;base64,${await decryptData((await Filesystem.readFile({
			path: `${IMAGE_DIR}/${entryId}.vault.img`,
			directory: Directory.Data,
			encoding: Encoding.UTF8
		})).data, masterPassword)}`;
	} catch {
		return null;
	}
}
/**
* Deletes an entry's image.
*/
async function deleteEntryImage(entryId) {
	try {
		await Filesystem.deleteFile({
			path: `${IMAGE_DIR}/${entryId}.vault.img`,
			directory: Directory.Data
		});
	} catch {}
}
/**
* Returns all stored images as a map of {entryId: base64JpegString} (unencrypted).
* Used for export.
*/
async function getAllImagesDecrypted(masterPassword) {
	try {
		const list = await Filesystem.readdir({
			path: IMAGE_DIR,
			directory: Directory.Data
		});
		const result = {};
		for (const file of list.files) {
			const name = typeof file === "string" ? file : file.name;
			if (!name.endsWith(".vault.img")) continue;
			const entryId = name.replace(".vault.img", "");
			result[entryId] = await decryptData((await Filesystem.readFile({
				path: `${IMAGE_DIR}/${name}`,
				directory: Directory.Data,
				encoding: Encoding.UTF8
			})).data, masterPassword);
		}
		return result;
	} catch {
		return {};
	}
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
var entryTitleEl = $("entry-title");
var entryUsername = $("entry-username");
var entryPassword = $("entry-password");
var entryTags = $("entry-tags");
var customFieldsContainer = $("custom-fields-container");
var btnAddCustomField = $("btn-add-custom-field");
var customFieldsLabel = $("custom-fields-label");
var entryImagePreview = $("entry-image-preview");
var entryImageThumb = $("entry-image-thumb");
var btnOcrCamera = $("btn-ocr-camera");
var btnOcrUpload = $("btn-ocr-upload");
var btnDeleteEntry = $("btn-delete-entry");
var ocrFileInput = $("ocr-file-input");
var ocrFullscreen = $("ocr-fullscreen");
var ocrProcessingOvl = $("ocr-processing-overlay");
var ocrImage = $("ocr-image");
var ocrWordsContainer = $("ocr-words-container");
var btnCloseOcr = $("btn-close-ocr");
var btnOcrDiscard = $("btn-ocr-discard");
var btnOcrKeep = $("btn-ocr-keep");
var wordPopup = $("word-popup");
var wordEditInput = $("word-edit-input");
var ocrSuggestionBar = $("ocr-suggestion-bar");
var suggTitle = $("sugg-title");
var suggUsername = $("sugg-username");
var suggPassword = $("sugg-password");
var suggTags = $("sugg-tags");
var ocrFieldEditorPanel = $("ocr-field-editor-panel");
var ocrEditorFieldName = $("ocr-editor-field-name");
var ocrEditorInput = $("ocr-editor-input");
var btnCloseOcrEditor = $("btn-close-ocr-editor");
var photoFullscreen = $("photo-fullscreen");
var photoFsImage = $("photo-fs-image");
var photoFsWrapper = $("photo-fs-wrapper");
var btnClosePhotoFs = $("btn-close-photo-fs");
var currentPassword = "";
var activeWordEl = null;
var _pendingImageFile = null;
var activeOcrEditField = null;
var _photoFsPanzoom = null;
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
		"#5D8A3C",
		"#2E7D5A"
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
}
btnCreate.addEventListener("click", async () => {
	_createMode = true;
	btnCreate.style.display = "none";
	strengthBarWrap.classList.remove("hidden");
	const name = await createNewVaultFile();
	if (name) {
		selectedFileName.textContent = name;
		btnUnlock.disabled = !masterPassword.value;
	}
});
authForm.addEventListener("submit", async (e) => {
	e.preventDefault();
	const pw = masterPassword.value;
	currentPassword = pw;
	authError.textContent = "";
	btnUnlock.disabled = true;
	try {
		if (_createMode) {
			setEntries([]);
			await writeVaultFile(await encryptData([], pw));
		} else {
			const raw = await readVaultFile();
			if (!raw || !raw.trim()) setEntries([]);
			else {
				const decrypted = await decryptData(raw, pw);
				setEntries(Array.isArray(decrypted) ? decrypted : []);
			}
		}
		showScreen("dashboard-screen");
		renderDashboard();
	} catch (err) {
		authError.textContent = "Wrong password or corrupted vault.";
		btnUnlock.disabled = false;
	}
});
function renderDashboard() {
	renderHashtagBar();
	renderEntries();
}
function renderHashtagBar() {
	hashtagBar.innerHTML = getAllTags().map((t) => `<button class="hashtag-chip" data-tag="${t}">#${t}</button>`).join("");
	hashtagBar.querySelectorAll(".hashtag-chip").forEach((chip) => {
		chip.addEventListener("click", () => {
			searchInput.value = "#" + chip.dataset.tag;
			renderEntries();
		});
	});
}
function renderEntries() {
	const results = searchEntries(searchInput.value.trim());
	entriesList.innerHTML = "";
	if (!results.length) {
		entriesList.innerHTML = `<div class="empty-state"><p>No entries yet.</p></div>`;
		return;
	}
	results.forEach((entry) => {
		const card = document.createElement("div");
		card.className = "entry-card";
		card.addEventListener("click", () => openEditor(entry));
		const dateStr = entry.date ? new Date(entry.date).toLocaleDateString("en-US", {
			month: "short",
			day: "numeric",
			year: "numeric"
		}) : "";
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
	try {
		btnExport.disabled = true;
		const result = await exportToUsb(generateExportText(), await getAllImagesDecrypted(currentPassword));
		if (result.success) alert(`Export complete! Saved txt + ${result.count} image(s) to USB.`);
		else alert("Export failed: " + (result.error || "Unknown error"));
	} catch (e) {
		alert("Export failed: " + e.message);
	} finally {
		btnExport.disabled = false;
	}
});
async function openEditor(entry = null) {
	entryForm.reset();
	customFieldsContainer.innerHTML = "";
	customFieldsLabel.style.display = "none";
	entryImagePreview.classList.add("hidden");
	_pendingImageFile = null;
	if (entry) {
		editorTitle.textContent = "Edit Entry";
		entryId.value = entry.id;
		entryDate.value = entry.date;
		entryTitleEl.value = entry.title;
		entryUsername.value = entry.username || "";
		entryPassword.value = entry.password || "";
		entryTags.value = (entry.tags || []).join(", ");
		if (entry.customFields && entry.customFields.length > 0) {
			customFieldsLabel.style.display = "";
			entry.customFields.forEach((f) => createCustomFieldRow(f.key, f.value));
		}
		btnDeleteEntry.style.display = "";
		const imgUrl = await loadEntryImage(entry.id, currentPassword);
		if (imgUrl) {
			entryImageThumb.src = imgUrl;
			entryImagePreview.classList.remove("hidden");
		}
	} else {
		editorTitle.textContent = "New Entry";
		entryId.value = entryDate.value = "";
		btnDeleteEntry.style.display = "none";
	}
	editorSheet.classList.add("active");
	editorBackdrop.classList.add("active");
}
function closeEditor() {
	editorSheet.classList.remove("active");
	editorBackdrop.classList.remove("active");
	_pendingImageFile = null;
}
btnAddEntry.addEventListener("click", () => openEditor());
btnCloseEditor.addEventListener("click", closeEditor);
editorBackdrop.addEventListener("click", closeEditor);
entryImagePreview.addEventListener("click", () => {
	const src = entryImageThumb.src;
	if (!src) return;
	photoFsImage.src = src;
	photoFullscreen.classList.remove("hidden");
	if (_photoFsPanzoom) _photoFsPanzoom.destroy();
	_photoFsPanzoom = Panzoom(photoFsWrapper, {
		maxScale: 5,
		minScale: 1,
		contain: "outside"
	});
	photoFsWrapper.addEventListener("wheel", _photoFsPanzoom.zoomWithWheel);
});
btnClosePhotoFs.addEventListener("click", () => {
	photoFullscreen.classList.add("hidden");
	if (_photoFsPanzoom) {
		_photoFsPanzoom.destroy();
		_photoFsPanzoom = null;
	}
	photoFsImage.src = "";
});
btnSaveEntry.addEventListener("click", async () => {
	if (!entryTitleEl.value.trim()) {
		entryTitleEl.focus();
		return;
	}
	const tags = entryTags.value.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean);
	const customFields = [];
	customFieldsContainer.querySelectorAll(".custom-field-row").forEach((row) => {
		const key = row.querySelector(".cf-key").value.trim();
		const val = row.querySelector(".cf-val").value.trim();
		if (key || val) customFields.push({
			key,
			value: val
		});
	});
	const data = {
		id: entryId.value || void 0,
		date: entryId.value ? entryDate.value : void 0,
		title: entryTitleEl.value.trim(),
		username: entryUsername.value.trim(),
		password: entryPassword.value,
		tags,
		customFields
	};
	try {
		if (data.id) updateEntry(data);
		else addEntry(data);
		if (_pendingImageFile) {
			if (data.id) await saveEntryImage(data.id, _pendingImageFile, currentPassword);
			_pendingImageFile = null;
		}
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
	await deleteEntryImage(id);
	try {
		await writeVaultFile(await encryptData(getEntries(), currentPassword));
		renderDashboard();
		closeEditor();
	} catch (err) {
		alert("Failed to delete: " + err.message);
	}
});
btnAddCustomField.addEventListener("click", () => {
	customFieldsLabel.style.display = "";
	createCustomFieldRow();
});
function createCustomFieldRow(key = "", value = "") {
	const row = document.createElement("div");
	row.className = "custom-field-row";
	row.innerHTML = `
        <div class="field-pill">
            <input type="text" class="cf-key" placeholder="Key (e.g. PIN)" value="${escHtml(key)}">
        </div>
        <div class="field-pill">
            <input type="text" class="cf-val" placeholder="Value" value="${escHtml(value)}">
        </div>
        <button type="button" class="btn-remove-field">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
    `;
	row.querySelector(".btn-remove-field").addEventListener("click", () => {
		row.remove();
		if (!customFieldsContainer.children.length) customFieldsLabel.style.display = "none";
	});
	customFieldsContainer.appendChild(row);
}
document.querySelectorAll(".btn-toggle-password").forEach((btn) => {
	btn.addEventListener("click", () => {
		const isPassword = entryPassword.type === "password";
		entryPassword.type = isPassword ? "text" : "password";
		btn.querySelector(".eye-show").style.display = isPassword ? "none" : "";
		btn.querySelector(".eye-hide").style.display = isPassword ? "" : "none";
	});
});
btnOcrCamera.addEventListener("click", async () => {
	try {
		const image = await Camera.getPhoto({
			quality: 90,
			allowEditing: false,
			resultType: CameraResultType.Uri,
			source: CameraSource.Camera
		});
		await startOcrFlow(await (await fetch(image.webPath)).blob());
	} catch (e) {
		console.error("Native Camera error:", e);
	}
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
var _currentOcrFile = null;
async function startOcrFlow(file) {
	_currentOcrFile = file;
	ocrFullscreen.classList.remove("hidden");
	ocrProcessingOvl.classList.remove("hidden");
	ocrWordsContainer.innerHTML = "";
	wordPopup.classList.add("hidden");
	ocrSuggestionBar.classList.add("hidden");
	ocrFieldEditorPanel.classList.remove("active");
	ocrFieldEditorPanel.classList.add("hidden");
	activeOcrEditField = null;
	if (window._pz) {
		window._pz.destroy();
		window._pz = null;
	}
	try {
		const words = await recognizeImage(file);
		await new Promise((resolve) => setTimeout(resolve, 800));
		const imgUrl = URL.createObjectURL(file);
		await new Promise((resolve) => {
			ocrImage.onload = resolve;
			ocrImage.src = imgUrl;
		});
		ocrProcessingOvl.classList.add("hidden");
		renderWordHighlights(words);
		const suggestions = suggestFields(words);
		if (suggestions.title) entryTitleEl.value = suggestions.title;
		if (suggestions.username) entryUsername.value = suggestions.username;
		if (suggestions.password) entryPassword.value = suggestions.password;
		if (suggestions.hashtags.length) entryTags.value = suggestions.hashtags.join(", ");
		updateOcrFooter();
		ocrSuggestionBar.classList.remove("hidden");
		const layer = document.getElementById("ocr-word-layer");
		window._pz = Panzoom(layer, {
			maxScale: 5,
			minScale: 1,
			contain: "outside"
		});
		layer.parentElement.addEventListener("wheel", window._pz.zoomWithWheel);
	} catch (err) {
		ocrProcessingOvl.classList.add("hidden");
		alert("OCR failed: " + err.message);
		closeOcr();
	}
}
function updateOcrFooter() {
	setMarquee(suggTitle, entryTitleEl.value.trim() || "—");
	setMarquee(suggUsername, entryUsername.value.trim() || "—");
	setMarquee(suggPassword, entryPassword.value.trim() || "—");
	setMarquee(suggTags, entryTags.value.trim() || "—");
}
function setMarquee(el, text) {
	el.classList.remove("scrolling");
	el.textContent = text;
	const parent = el.parentElement;
	if (el.scrollWidth > parent.offsetWidth + 8) {
		el.textContent = text + "  " + text;
		el.classList.add("scrolling");
	}
}
ocrSuggestionBar.querySelectorAll(".suggestion-item").forEach((item) => {
	item.addEventListener("click", () => {
		const field = item.dataset.field;
		openOcrFieldEditor(field);
	});
});
function openOcrFieldEditor(field) {
	activeOcrEditField = field;
	ocrFieldEditorPanel.classList.remove("hidden");
	ocrFieldEditorPanel.offsetHeight;
	ocrFieldEditorPanel.classList.add("active");
	ocrEditorFieldName.textContent = `Editing ${field === "tag" ? "Tags" : field.charAt(0).toUpperCase() + field.slice(1)}`;
	let val = "";
	if (field === "title") val = entryTitleEl.value;
	else if (field === "username") val = entryUsername.value;
	else if (field === "password") val = entryPassword.value;
	else if (field === "tag") val = entryTags.value;
	ocrEditorInput.value = val;
	ocrEditorInput.focus();
}
ocrEditorInput.addEventListener("input", () => {
	const val = ocrEditorInput.value;
	if (activeOcrEditField === "title") entryTitleEl.value = val;
	else if (activeOcrEditField === "username") entryUsername.value = val;
	else if (activeOcrEditField === "password") entryPassword.value = val;
	else if (activeOcrEditField === "tag") entryTags.value = val;
	updateOcrFooter();
});
btnCloseOcrEditor.addEventListener("click", () => {
	ocrFieldEditorPanel.classList.remove("active");
	setTimeout(() => {
		if (!activeOcrEditField) ocrFieldEditorPanel.classList.add("hidden");
	}, 250);
	activeOcrEditField = null;
});
btnOcrDiscard.addEventListener("click", () => {
	_pendingImageFile = null;
	closeOcr();
});
btnOcrKeep.addEventListener("click", () => {
	_pendingImageFile = _currentOcrFile;
	if (_currentOcrFile) {
		entryImageThumb.src = URL.createObjectURL(_currentOcrFile);
		entryImagePreview.classList.remove("hidden");
	}
	closeOcr();
});
function renderWordHighlights(words) {
	ocrWordsContainer.innerHTML = "";
	const { w: natW, h: natH } = getImageDimensions();
	if (!natW || !natH) return;
	words.forEach((word) => {
		const el = document.createElement("div");
		el.className = "ocr-word-hit";
		el.textContent = "";
		el.style.left = `${word.x / natW * 100}%`;
		el.style.top = `${word.y / natH * 100}%`;
		el.style.width = `${word.w / natW * 100}%`;
		el.style.height = `${word.h / natH * 100}%`;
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
	if (activeOcrEditField) {
		let currentVal = ocrEditorInput.value.trim();
		if (activeOcrEditField === "title") ocrEditorInput.value = currentVal ? `${currentVal} ${text}` : text;
		else if (activeOcrEditField === "tag") ocrEditorInput.value = currentVal ? `${currentVal}, ${text}` : text;
		else ocrEditorInput.value = text;
		ocrEditorInput.dispatchEvent(new Event("input"));
		el.style.backgroundColor = "rgba(212, 175, 55, 0.4)";
		setTimeout(() => {
			el.style.backgroundColor = "";
		}, 300);
	} else {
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
	}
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
				entryTitleEl.value = entryTitleEl.value ? entryTitleEl.value + " " + value : value;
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
		updateOcrFooter();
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
	ocrSuggestionBar.classList.add("hidden");
	ocrFieldEditorPanel.classList.remove("active");
	ocrFieldEditorPanel.classList.add("hidden");
	activeOcrEditField = null;
	wordPopup.classList.add("hidden");
	if (activeWordEl) {
		activeWordEl.classList.remove("active");
		activeWordEl = null;
	}
	URL.revokeObjectURL(ocrImage.src);
}
btnCloseOcr.addEventListener("click", () => {
	_pendingImageFile = null;
	_currentOcrFile = null;
	closeOcr();
});
//#endregion
export { WebPlugin as n, buildRequestInit as r, Encoding as t };
