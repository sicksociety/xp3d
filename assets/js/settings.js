import Alpine from "alpinejs";
import { Modal } from "bootstrap";
import { serializeJSON } from "@ctfdio/ctfd-js/forms";

import CTFd from "./index";
import { copyToClipboard } from "./utils/clipboard";

window.Alpine = Alpine;

Alpine.data("SettingsForm", () => ({
  success: null,
  error: null,
  initial: null,
  errors: [],

  init() {
    this.initial = serializeJSON(this.$el);
  },

  async updateProfile() {
    this.success = null;
    this.error = null;
    this.errors = [];

    let data = serializeJSON(this.$el, this.initial, true);

    // Process fields[id] to fields: {}
    data.fields = [];
    for (const property in data) {
      if (property.match(/fields\[\d+\]/)) {
        let field = {};
        let id = parseInt(property.slice(7, -1));
        field["field_id"] = id;
        field["value"] = data[property];
        data.fields.push(field);
        delete data[property];
      }
    }

    // Send API request
    const response = await CTFd.pages.settings.updateSettings(data);
    if (response.success) {
      this.success = true;
      this.error = false;

      setTimeout(() => {
        this.success = null;
        this.error = null;
      }, 3000);
    } else {
      this.success = false;
      this.error = true;

      Object.keys(response.errors).map(error => {
        const error_msg = response.errors[error];
        this.errors.push(error_msg);
      });
    }
  },
}));

Alpine.data("TokensForm", () => ({
  token: null,
  busy: false,
  failed: false,

  async generateToken() {
    if (this.busy) return;
    this.busy = true;
    this.failed = false;
    const data = serializeJSON(this.$el);

    if (!data.expiration) {
      delete data.expiration;
    }
    try {
      const response = await CTFd.pages.settings.generateToken(data);
      this.token = response?.data?.value;
      this.failed = !this.token;
      if (!this.failed) Modal.getOrCreateInstance(this.$refs.tokenModal).show();
    } catch {
      this.failed = true;
    } finally {
      this.busy = false;
    }
  },

  copyToken() {
    copyToClipboard(this.$refs.token);
  },
}));

Alpine.data("Tokens", () => ({
  selectedTokenId: null,
  busy: false,
  failed: false,

  deleteTokenModal(tokenId) {
    if (this.busy) return;
    this.selectedTokenId = tokenId;
    Modal.getOrCreateInstance(this.$refs.confirmModal).show();
  },

  async deleteSelectedToken() {
    if (this.busy || this.selectedTokenId === null) return;
    const tokenId = this.selectedTokenId;
    this.busy = true;
    this.failed = false;
    try {
      const response = await CTFd.pages.settings.deleteToken(tokenId);
      if (response?.success) this.$refs[`token-${tokenId}`]?.remove();
      else this.failed = true;
    } catch {
      this.failed = true;
    } finally {
      this.busy = false;
    }
  },
}));

Alpine.start();
