/******/ (() => { // webpackBootstrap
/******/ 	// runtime can't be in strict mode because a global variable is assign and maybe created.
/******/ 	var __webpack_modules__ = ({

/***/ "./src/admin/components/AdminNav.tsx"
/*!*******************************************!*\
  !*** ./src/admin/components/AdminNav.tsx ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ AdminNav)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _hiddenTabs__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../hiddenTabs */ "./src/admin/hiddenTabs.ts");



/**
 * Nav do painel: as abas agrupadas por área (Catálogo · Vendas · Marketplace ·
 * Pessoas/Sistema) com divisórias, para 14 itens não virarem uma fileira
 * confusa. As cores/dark vêm dos tokens --sc-* (corrigidos no dark.less).
 */
const GROUPS = [[['dashboard', 'fas fa-chart-line', 'dashboard']], [['products', 'fas fa-box', 'products'], ['packages', 'fab fa-php', 'packages'], ['courses', 'fas fa-graduation-cap', 'courses'], ['books', 'fas fa-book', 'books']], [['orders', 'fas fa-shopping-bag', 'orders'], ['subscriptions', 'fas fa-sync-alt', 'subscriptions'], ['plans', 'fas fa-layer-group', 'plans'], ['coupons', 'fas fa-ticket-alt', 'coupons'], ['gift-cards', 'fas fa-gift', 'gift_cards'], ['collections', 'fas fa-layer-group', 'collections'], ['bundles', 'fas fa-boxes', 'bundles'], ['manual-activations', 'fas fa-bolt', 'manual_activations']], [['sellers', 'fas fa-store', 'sellers'], ['seller-reviews', 'fas fa-star', 'seller_reviews'], ['payouts', 'fas fa-money-bill-wave', 'payouts']], [['customers', 'fas fa-users', 'customers'], ['product-reports', 'fas fa-flag', 'product_reports'], ['settings', 'fas fa-cog', 'settings']]];
function AdminNav(current, trailing) {
  const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
    id: 'ramon-marketplace'
  });
  const hrefFor = tab => tab === 'dashboard' ? base : base + '?tab=' + tab;
  const link = _ref => {
    let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 3),
      tab = _ref2[0],
      icon = _ref2[1],
      key = _ref2[2];
    return m("a", {
      key: tab,
      className: 'MarketplaceAdminNav-link ' + (current === tab ? 'active' : ''),
      href: hrefFor(tab),
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.nav.' + key),
      onclick: e => {
        e.preventDefault();
        m.route.set(hrefFor(tab));
      }
    }, m("i", {
      className: icon
    }), m("span", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.nav.' + key)));
  };

  // Recursos desligados nas Configurações somem do nav (vendedores, cursos,
  // livros, planos, composer). Os tabs viram dashboard em MarketplaceAdminPage.
  const hidden = (0,_hiddenTabs__WEBPACK_IMPORTED_MODULE_2__.hiddenAdminTabs)();
  const groups = GROUPS.map(g => g.filter(_ref3 => {
    let _ref4 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref3, 1),
      tab = _ref4[0];
    return !hidden.has(tab);
  })).filter(g => g.length > 0);

  // Array PLANO com todos os vnodes keyed (links + divisórias) — Mithril exige
  // que num fragmento ou todos tenham key ou nenhum tenha.
  const children = [];
  groups.forEach((group, i) => {
    if (i > 0) {
      children.push(m("span", {
        key: 'div' + i,
        className: "MarketplaceAdminNav-divider"
      }));
    }
    group.forEach(item => children.push(link(item)));
  });
  return m("nav", {
    className: "MarketplaceAdminNav"
  }, m("div", {
    className: "MarketplaceAdminNav-links"
  }, children), trailing && m("div", {
    className: "MarketplaceAdminNav-trailing"
  }, trailing));
}
flarum.reg.add('ramon-marketplace', 'admin/components/AdminNav', AdminNav);

/***/ },

/***/ "./src/admin/components/BatchStockModal.tsx"
/*!**************************************************!*\
  !*** ./src/admin/components/BatchStockModal.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ BatchStockModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");






/**
 * Gestão de estoque em lote: lista os produtos físicos com um input de estoque
 * cada e salva tudo numa chamada (PATCH /admin/products/batch-stock).
 */
class BatchStockModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "rows", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "stocks", {});
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/products?type=physical&limit=500').then(r => {
      var _r$data;
      this.rows = (_r$data = r.data) != null ? _r$data : [];
      this.rows.forEach(p => {
        var _p$stock;
        return this.stocks[p.id] = Number((_p$stock = p.stock) != null ? _p$stock : 0);
      });
      this.loading = false;
      m.redraw();
    }).catch(() => {
      this.loading = false;
      m.redraw();
    });
  }
  className() {
    return 'Modal--large BatchStockModal';
  }
  title() {
    return this.t('title');
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.batch_stock.' + k, vars);
  }
  content() {
    return m("div", {
      className: "Modal-body"
    }, this.loading ? m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), null) : this.rows.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('empty')) : m('[', null, m("div", {
      className: "BatchStock-list"
    }, this.rows.map(p => m("div", {
      className: "BatchStock-row",
      key: p.id
    }, m("span", {
      className: "BatchStock-name"
    }, p.name), m("input", {
      className: "FormControl BatchStock-input",
      type: "number",
      min: "0",
      "aria-label": p.name,
      value: this.stocks[p.id],
      oninput: e => this.stocks[p.id] = Math.max(0, Number(e.target.value))
    })))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      type: "button",
      className: "Button Button--primary",
      loading: this.saving,
      onclick: e => this.onsubmit(e)
    }, this.t('save'))));
  }
  onsubmit(e) {
    e.preventDefault();
    this.saving = true;
    const items = this.rows.map(p => {
      var _this$stocks$p$id;
      return {
        id: p.id,
        stock: (_this$stocks$p$id = this.stocks[p.id]) != null ? _this$stocks$p$id : 0
      };
    });
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', '/marketplace/admin/products/batch-stock', {
      items
    }).then(r => {
      var _r$data$updated, _r$data2, _this$attrs$onSaved, _this$attrs;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved', {
        n: (_r$data$updated = (_r$data2 = r.data) == null ? void 0 : _r$data2.updated) != null ? _r$data$updated : 0
      }));
      this.hide();
      (_this$attrs$onSaved = (_this$attrs = this.attrs).onSaved) == null || _this$attrs$onSaved.call(_this$attrs);
    }).catch(() => {
      this.saving = false;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_error'));
      m.redraw();
    });
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/BatchStockModal', BatchStockModal);

/***/ },

/***/ "./src/admin/components/BookFormModal.tsx"
/*!************************************************!*\
  !*** ./src/admin/components/BookFormModal.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ BookFormModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");





const FORMATS = ['ebook', 'pdf', 'epub', 'audiobook'];

/**
 * Modal de edição de livro. Carrega os metadados do livro selecionado e
 * expõe a venda (criar produto digital ligado). O arquivo (PDF/epub) é
 * enviado depois na aba Produtos, reusando o upload seguro existente.
 */
class BookFormModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "form", {
      id: 0,
      title: '',
      authors: '',
      isbn: '',
      language: '',
      format: 'ebook',
      publisher: '',
      year: null,
      edition: '',
      cover_image: '',
      sample_url: '',
      page_count: null,
      overview: '',
      active: true
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "newProductPrice", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "creatingProduct", false);
  }
  oninit(vnode) {
    var _b$title, _b$authors, _b$format, _b$active;
    super.oninit(vnode);
    const b = this.attrs.book;
    this.form.id = b.id;
    this.form.title = (_b$title = b.title) != null ? _b$title : '';
    this.form.authors = (_b$authors = b.authors) != null ? _b$authors : '';
    this.form.format = (_b$format = b.format) != null ? _b$format : 'ebook';
    this.form.active = (_b$active = b.active) != null ? _b$active : true;
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.books.' + k, vars);
  }
  className() {
    return 'Modal--medium MpAdminModal MpAdminModal--md BookFormModal';
  }
  title() {
    return this.t('edit') || this.t('save');
  }
  content() {
    const b = this.form;
    return m("div", {
      className: "MpAdminModal-inner"
    }, m("div", {
      className: "Modal-body"
    }, m("div", {
      className: "MpForm"
    }, m("div", {
      className: "MpForm-row2"
    }, this.field('field_title', 'title'), this.field('field_authors', 'authors')), m("div", {
      className: "MpForm-row2"
    }, m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_format')), m("select", {
      className: "FormControl",
      value: b.format,
      onchange: e => b.format = e.target.value
    }, FORMATS.map(f => m("option", {
      key: f,
      value: f
    }, f)))), this.field('field_language', 'language')), m("div", {
      className: "MpForm-row2"
    }, this.field('field_isbn', 'isbn'), this.field('field_publisher', 'publisher')), m("div", {
      className: "MpForm-row3"
    }, this.field('field_year', 'year', 'number'), this.field('field_edition', 'edition'), this.field('field_page_count', 'page_count', 'number')), m("div", {
      className: "MpForm-row2"
    }, this.field('field_cover_image', 'cover_image'), this.field('field_sample_url', 'sample_url')), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_overview')), m("textarea", {
      className: "FormControl",
      rows: 3,
      value: b.overview || '',
      oninput: e => b.overview = e.target.value
    })), m("label", {
      className: "MpToggle"
    }, m("input", {
      type: "checkbox",
      checked: b.active,
      onchange: e => b.active = e.target.checked
    }), m("span", {
      className: "MpToggle-track"
    }), m("span", {
      className: "MpToggle-label"
    }, this.t('field_active'))), m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('sell_title')), m("p", {
      className: "MpForm-sectionHint"
    }, this.t('sell_hint')), m("div", {
      className: "MpForm-row2"
    }, m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('product_price')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      value: this.newProductPrice,
      oninput: e => this.newProductPrice = e.target.value
    })), m("div", {
      className: "MpForm-field",
      style: {
        justifyContent: 'flex-end'
      }
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      icon: "fas fa-book",
      loading: this.creatingProduct,
      onclick: () => this.createProduct()
    }, this.t('create_product'))))))), m("div", {
      className: "MpAdminModal-footer"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => this.hide()
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.books.back') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-save",
      loading: this.saving,
      onclick: () => this.save()
    }, this.t('save'))));
  }
  field(label, key, type) {
    var _ref;
    if (type === void 0) {
      type = 'text';
    }
    const b = this.form;
    return m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t(label)), m("input", {
      className: "FormControl",
      type: type,
      value: (_ref = b[key]) != null ? _ref : '',
      oninput: e => this.form[key] = e.target.value
    }));
  }
  onsubmit(e) {
    e.preventDefault();
    this.save();
  }
  async save() {
    if (this.saving) return;
    this.saving = true;
    m.redraw();
    const b = this.form;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/books/".concat(b.id), {
        title: b.title,
        authors: b.authors,
        isbn: b.isbn,
        language: b.language,
        format: b.format,
        publisher: b.publisher,
        year: b.year,
        edition: b.edition,
        cover_image: b.cover_image,
        sample_url: b.sample_url,
        page_count: b.page_count,
        overview: b.overview,
        active: b.active
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      this.attrs.onSaved();
      this.hide();
    } catch (e) {
      this.saving = false;
      m.redraw();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    }
  }
  async createProduct() {
    if (this.creatingProduct) return;
    this.creatingProduct = true;
    m.redraw();
    try {
      const price = this.newProductPrice.trim() ? Number(this.newProductPrice) : 0;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/admin/books/".concat(this.form.id, "/product"), {
        price
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('product_created'));
      this.newProductPrice = '';
      this.attrs.onSaved();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    } finally {
      this.creatingProduct = false;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/BookFormModal', BookFormModal);

/***/ },

/***/ "./src/admin/components/BundleFormModal.tsx"
/*!**************************************************!*\
  !*** ./src/admin/components/BundleFormModal.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ BundleFormModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");





/**
 * Modal de criação/edição de pacote (bundle). Combina 2+ produtos one-time
 * num preço único; o checkout rateia o valor proporcionalmente entre os
 * itens. Reusa o picker de produtos, o preview de economia e o uploader de
 * imagem do editor antigo, agora dentro do shell uniforme de modal.
 */
class BundleFormModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", this.emptyDraft());
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "selectedProduct", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "pendingFile", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
  }
  emptyDraft() {
    return {
      name: '',
      description: '',
      image: '',
      price: 0,
      sort_order: 0,
      active: true,
      products: []
    };
  }
  oninit(vnode) {
    super.oninit(vnode);
    const b = this.attrs.bundle;
    if (b) {
      var _b$description, _b$image;
      this.draft = {
        name: b.name,
        description: (_b$description = b.description) != null ? _b$description : '',
        image: (_b$image = b.image) != null ? _b$image : '',
        price: b.price,
        sort_order: b.sort_order,
        active: b.active,
        products: (b.products || []).map(p => ({
          product_id: p.id,
          quantity: p.quantity
        }))
      };
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.bundles.' + k, vars);
  }
  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg BundleFormModal';
  }
  title() {
    return this.attrs.bundle ? this.t('edit_title') || 'Editar pacote' : this.t('new_title') || 'Novo pacote';
  }
  formatMoney(v) {
    var _app$data$settings;
    const symbol = ((_app$data$settings = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().data).settings) == null ? void 0 : _app$data$settings['marketplace.currency_symbol']) || 'R$';
    return "".concat(symbol, " ").concat(Number(v).toFixed(2));
  }
  content() {
    var _app$data$settings2;
    const productMap = new Map(this.attrs.productOpts.map(p => [p.id, p]));
    const draftListSum = this.draft.products.reduce((s, it) => {
      var _p$price;
      const p = productMap.get(it.product_id);
      return s + ((_p$price = p == null ? void 0 : p.price) != null ? _p$price : 0) * it.quantity;
    }, 0);
    const draftDiscount = draftListSum - this.draft.price;
    const draftDiscountPct = draftListSum > 0 ? Math.round(draftDiscount / draftListSum * 100) : 0;
    return m("div", {
      className: "MpAdminModal-inner"
    }, m("div", {
      className: "Modal-body"
    }, m("div", {
      className: "MpForm"
    }, m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('section_identity') || 'Identificação'), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_name') || 'Nome do pacote'), m("input", {
      className: "FormControl",
      placeholder: this.t('placeholder_name') || 'ex.: Pacote Starter, Combo Premium',
      value: this.draft.name,
      maxlength: 180,
      oninput: e => this.draft.name = e.target.value
    }), m("small", {
      className: "MpForm-hint"
    }, this.t('hint_name') || 'Nome visível na loja. O slug é gerado automaticamente a partir desse nome.')), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_description') || 'Descrição (opcional)'), m("textarea", {
      className: "FormControl",
      rows: 2,
      placeholder: this.t('placeholder_description') || 'Linha curta explicando o que o cliente recebe ao comprar este pacote.',
      value: this.draft.description,
      oninput: e => this.draft.description = e.target.value
    }))), m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('section_products') || 'Produtos do pacote'), m("p", {
      className: "MpForm-sectionHint"
    }, this.t('hint_products') || 'Selecione no mínimo 2 produtos one-time. Assinaturas não podem ser combinadas em pacotes.'), m("div", {
      className: "MpForm-row2",
      style: {
        gridTemplateColumns: '1fr auto',
        alignItems: 'end'
      }
    }, m("select", {
      className: "FormControl",
      value: this.selectedProduct,
      onchange: e => this.selectedProduct = Number(e.target.value)
    }, [m("option", {
      key: "__static",
      value: 0
    }, this.t('pick_product') || '- escolha um produto para adicionar -'), ...this.attrs.productOpts.filter(p => !this.draft.products.find(x => x.product_id === p.id)).map(p => m("option", {
      key: p.id,
      value: p.id
    }, p.name, " - ", this.formatMoney(p.price)))]), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      disabled: !this.selectedProduct,
      onclick: () => this.addProductToDraft()
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('add_product') || 'Adicionar')), this.draft.products.length === 0 ? m("p", {
      className: "MpForm-hint"
    }, this.t('no_products_yet') || 'Adicione ao menos 2 produtos acima para montar o pacote.') : m("ul", {
      className: "MpAdminForm-bundleList"
    }, this.draft.products.map((bp, idx) => {
      const p = productMap.get(bp.product_id);
      if (!p) return null;
      return m("li", {
        key: bp.product_id
      }, m("span", {
        className: "MpAdminForm-bundleList-idx"
      }, idx + 1), m("span", {
        className: "MpAdminForm-bundleList-name"
      }, p.name), m("span", {
        className: "MpAdminForm-bundleList-price"
      }, this.formatMoney(p.price)), m("label", {
        className: "MpAdminForm-bundleList-qty"
      }, m("small", null, this.t('quantity') || 'Qtd'), m("input", {
        type: "number",
        min: "1",
        value: bp.quantity,
        onchange: e => {
          bp.quantity = Math.max(1, Number(e.target.value));
          m.redraw();
        }
      })), m("span", {
        className: "MpAdminForm-bundleList-subtotal"
      }, this.formatMoney(p.price * bp.quantity)), m("button", {
        type: "button",
        className: "MpAdminForm-bundleList-remove",
        title: this.t('remove') || 'Remover',
        onclick: () => {
          this.draft.products = this.draft.products.filter(x => x.product_id !== bp.product_id);
          m.redraw();
        }
      }, m("i", {
        className: "fas fa-times"
      })));
    }))), m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('section_pricing') || 'Preço'), m("div", {
      className: "MpForm-row2"
    }, m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_price') || 'Preço final do pacote'), m("div", {
      className: "MpAdminForm-inputUnit"
    }, m("input", {
      className: "FormControl",
      type: "number",
      min: "0.01",
      step: "0.01",
      placeholder: "0.00",
      value: this.draft.price,
      oninput: e => this.draft.price = Number(e.target.value)
    }), m("span", null, ((_app$data$settings2 = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().data).settings) == null ? void 0 : _app$data$settings2['marketplace.currency_symbol']) || 'R$')), m("small", {
      className: "MpForm-hint"
    }, this.t('hint_price') || 'O cliente paga este valor uma única vez. O Stripe recebe N line items com preços rateados proporcionalmente.')), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_image') || 'Imagem (opcional)'), m("div", {
      className: "MpAdminForm-uploader"
    }, this.draft.image ? m("div", {
      className: "MpAdminForm-uploader-preview"
    }, m("img", {
      src: this.draft.image.startsWith('blob:') || this.draft.image.startsWith('http') ? this.draft.image : "/assets/marketplace/".concat(this.draft.image),
      alt: ""
    }), m("button", {
      type: "button",
      className: "MpAdminForm-uploader-remove",
      title: this.t('remove_image') || 'Remover imagem',
      onclick: () => this.onFileSelect(null)
    }, m("i", {
      className: "fas fa-times"
    }))) : m("label", {
      className: "MpAdminForm-uploader-drop"
    }, m("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/gif,image/webp",
      onchange: e => {
        var _files$, _files;
        return this.onFileSelect((_files$ = (_files = e.target.files) == null ? void 0 : _files[0]) != null ? _files$ : null);
      },
      style: {
        display: 'none'
      }
    }), m("i", {
      className: "fas fa-cloud-upload-alt"
    }), m("strong", null, this.t('upload_image') || 'Selecionar imagem'), m("small", null, this.t('upload_hint') || 'JPG, PNG, GIF, WebP - máx 2MB'))))), m("div", {
      className: 'MpAdminForm-preview ' + (draftDiscount > 0 ? 'is-saving' : draftDiscount < 0 ? 'is-warn' : '')
    }, m("i", {
      className: draftDiscount > 0 ? 'fas fa-tag' : 'fas fa-equals'
    }), m("div", {
      className: "MpAdminForm-preview-rows"
    }, m("div", null, m("span", null, this.t('preview_list') || 'Soma de lista', ":"), m("strong", null, this.formatMoney(draftListSum))), m("div", null, m("span", null, this.t('preview_bundle') || 'Preço do pacote', ":"), m("strong", null, this.formatMoney(this.draft.price))), m("div", null, m("span", null, this.t('preview_savings') || 'Economia', ":"), m("strong", null, draftDiscount > 0 ? "".concat(this.formatMoney(draftDiscount), " (").concat(draftDiscountPct, "%)") : draftDiscount < 0 ? this.t('preview_overprice') || 'Preço acima da soma - confira' : '-'))))), m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('section_display') || 'Exibição'), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_sort') || 'Ordem de exibição'), m("input", {
      className: "FormControl",
      type: "number",
      placeholder: "0",
      value: this.draft.sort_order,
      oninput: e => this.draft.sort_order = Number(e.target.value)
    }), m("small", {
      className: "MpForm-hint"
    }, this.t('hint_sort') || 'Menor número aparece primeiro na seção de pacotes da loja.'))))), m("div", {
      className: "MpAdminModal-footer"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => this.hide(),
      disabled: this.saving
    }, this.t('cancel') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-check",
      loading: this.saving,
      onclick: () => this.save()
    }, this.attrs.bundle ? this.t('save') || 'Salvar alterações' : this.t('create') || 'Criar pacote')));
  }
  addProductToDraft() {
    if (!this.selectedProduct) return;
    if (this.draft.products.find(p => p.product_id === this.selectedProduct)) return;
    this.draft.products.push({
      product_id: this.selectedProduct,
      quantity: 1
    });
    this.selectedProduct = 0;
    m.redraw();
  }
  onFileSelect(file) {
    if (!file) {
      this.pendingFile = null;
      this.draft.image = '';
      m.redraw();
      return;
    }
    if (!/^image\//.test(file.type)) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('invalid_image') || 'Selecione uma imagem (jpg, png, gif, webp)');
      return;
    }
    this.pendingFile = file;
    this.draft.image = URL.createObjectURL(file);
    m.redraw();
  }
  async uploadImage(bundleId, file) {
    var _json$data$image, _json$data;
    const fd = new FormData();
    fd.append('file', file);
    const apiUrl = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') || '/api') + "/marketplace/admin/bundles/".concat(bundleId, "/image");
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken
      },
      credentials: 'include',
      body: fd
    });
    if (!res.ok) throw new Error('upload_failed');
    const json = await res.json();
    return (_json$data$image = json == null || (_json$data = json.data) == null ? void 0 : _json$data.image) != null ? _json$data$image : null;
  }
  onsubmit(e) {
    e.preventDefault();
    this.save();
  }
  async save() {
    if (this.saving) return;
    if (!this.draft.name.trim()) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('invalid_name') || 'Nome obrigatório');
      return;
    }
    if (this.draft.products.length < 2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('min_two_products') || 'Bundle precisa de pelo menos 2 produtos');
      return;
    }
    if (this.draft.price <= 0) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('invalid_price') || 'Defina um preço maior que zero');
      return;
    }
    this.saving = true;
    m.redraw();
    try {
      var _this$attrs$bundle;
      let bundleId;
      const editId = (_this$attrs$bundle = this.attrs.bundle) == null ? void 0 : _this$attrs$bundle.id;
      if (editId) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/bundles/".concat(editId), this.draft);
        bundleId = editId;
      } else {
        var _r$data;
        const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/bundles', this.draft);
        bundleId = (_r$data = r.data) == null ? void 0 : _r$data.id;
      }
      if (bundleId && this.pendingFile) {
        await this.uploadImage(bundleId, this.pendingFile);
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, editId ? this.t('updated') || 'Bundle atualizado' : this.t('created') || 'Bundle criado');
      this.attrs.onSaved();
      this.hide();
    } catch (e) {
      var _e$response$error, _e$response;
      const err = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'error';
      this.saving = false;
      m.redraw();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('err_' + err) || this.t('error') || 'Erro');
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/BundleFormModal', BundleFormModal);

/***/ },

/***/ "./src/admin/components/CourseFormModal.tsx"
/*!**************************************************!*\
  !*** ./src/admin/components/CourseFormModal.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CourseFormModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");






/**
 * Modal de edição de curso: carrega os metadados completos e as aulas (embed
 * ou vídeo self-hosted) do curso selecionado. A venda é configurada ligando
 * um produto ao curso (botão "Criar produto"). Salvar metadados, aulas e
 * upload de vídeo reusam os mesmos endpoints da tela antiga.
 */
class CourseFormModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "course", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loadingDetail", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "newLesson", {
      title: '',
      source: 'embed',
      video_url: '',
      is_preview: false
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadingFor", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploadProgress", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "removingVideoFor", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "newProductPrice", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "creatingProduct", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.loadDetail();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.courses.' + k, vars);
  }
  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg CourseFormModal';
  }
  title() {
    return this.course ? this.course.title : this.t('edit') || this.t('save_course');
  }
  async loadDetail() {
    this.loadingDetail = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/courses/".concat(this.attrs.courseId));
      this.course = r.data;
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('load_failed'));
      this.hide();
    } finally {
      this.loadingDetail = false;
      m.redraw();
    }
  }
  content() {
    if (this.loadingDetail || !this.course) {
      return m("div", {
        className: "Modal-body",
        style: {
          textAlign: 'center',
          padding: '48px'
        }
      }, m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), null));
    }
    const c = this.course;
    return m("div", {
      className: "MpAdminModal-inner"
    }, m("div", {
      className: "Modal-body"
    }, m("div", {
      className: "MpForm"
    }, m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_title')), m("input", {
      className: "FormControl",
      value: c.title,
      oninput: e => c.title = e.target.value
    })), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_intro_video')), m("input", {
      className: "FormControl",
      value: c.intro_video_url || '',
      oninput: e => c.intro_video_url = e.target.value
    })), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_overview')), m("textarea", {
      className: "FormControl",
      rows: 3,
      value: c.overview || '',
      oninput: e => c.overview = e.target.value
    })), m("div", {
      className: "MpForm-row2"
    }, m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_unlock_threshold')), m("input", {
      className: "FormControl",
      type: "number",
      min: "1",
      max: "100",
      value: c.unlock_threshold_pct,
      oninput: e => c.unlock_threshold_pct = Number(e.target.value)
    })), m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('field_heartbeat')), m("input", {
      className: "FormControl",
      type: "number",
      min: "1",
      max: "120",
      value: c.heartbeat_interval,
      oninput: e => c.heartbeat_interval = Number(e.target.value)
    }))), m("label", {
      className: "MpToggle"
    }, m("input", {
      type: "checkbox",
      checked: c.active,
      onchange: e => c.active = e.target.checked
    }), m("span", {
      className: "MpToggle-track"
    }), m("span", {
      className: "MpToggle-label"
    }, this.t('field_active'))), m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('sell_title')), c.products.length > 0 ? m("p", {
      className: "MpForm-hint"
    }, m("i", {
      className: "fas fa-check-circle",
      style: {
        color: 'var(--mp-success)'
      }
    }), ' ', this.t('linked_products', {
      names: c.products.map(p => p.name).join(', ')
    })) : m('[', null, m("p", {
      className: "MpForm-sectionHint"
    }, this.t('no_linked_products')), m("div", {
      className: "MpForm-row2"
    }, m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('product_price')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      value: this.newProductPrice,
      oninput: e => this.newProductPrice = e.target.value
    })), m("div", {
      className: "MpForm-field",
      style: {
        justifyContent: 'flex-end'
      }
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      icon: "fas fa-store",
      loading: this.creatingProduct,
      onclick: () => this.createProduct()
    }, this.t('create_product')))))), m("p", {
      className: "MpForm-hint"
    }, m("i", {
      className: "fas fa-exclamation-triangle",
      style: {
        color: 'var(--mp-warning)'
      }
    }), " ", this.t('embed_warning')), m("div", {
      className: "MpForm-section"
    }, m("span", {
      className: "MpForm-sectionTitle"
    }, this.t('lessons')), c.lessons.length === 0 ? m("p", {
      className: "MpForm-sectionHint"
    }, this.t('no_lessons')) : m("div", {
      className: "MarketplaceAdmin-lessons"
    }, c.lessons.map(l => this.renderLessonRow(l))), m("div", {
      className: "MarketplaceAdmin-newCategory"
    }, m("input", {
      className: "FormControl",
      placeholder: this.t('lesson_title'),
      value: this.newLesson.title || '',
      oninput: e => this.newLesson.title = e.target.value
    }), m("select", {
      className: "FormControl",
      value: this.newLesson.source,
      onchange: e => this.newLesson.source = e.target.value
    }, m("option", {
      value: "embed"
    }, this.t('source_embed')), m("option", {
      value: "upload"
    }, this.t('source_upload'))), this.newLesson.source === 'embed' && m("input", {
      className: "FormControl",
      placeholder: this.t('video_url'),
      value: this.newLesson.video_url || '',
      oninput: e => this.newLesson.video_url = e.target.value
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      onclick: () => this.addLesson()
    }, this.t('add')))))), m("div", {
      className: "MpAdminModal-footer"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => this.hide()
    }, this.t('back') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-save",
      loading: this.saving,
      onclick: () => this.save()
    }, this.t('save_course'))));
  }
  renderLessonRow(l) {
    return m("div", {
      className: "MarketplaceAdmin-lessonRow",
      key: l.id
    }, m("div", {
      className: "MarketplaceAdmin-lessonGrid"
    }, m("label", null, this.t('lesson_position'), m("input", {
      className: "FormControl",
      type: "number",
      value: l.position,
      oninput: e => l.position = Number(e.target.value)
    })), m("label", {
      className: "MarketplaceAdmin-fullRow"
    }, this.t('lesson_title'), m("input", {
      className: "FormControl",
      value: l.title,
      oninput: e => l.title = e.target.value
    })), m("label", null, this.t('lesson_source'), m("select", {
      className: "FormControl",
      value: l.source,
      onchange: e => l.source = e.target.value
    }, m("option", {
      value: "embed"
    }, this.t('source_embed')), m("option", {
      value: "upload"
    }, this.t('source_upload')))), l.source === 'embed' ? m("label", {
      className: "MarketplaceAdmin-fullRow"
    }, this.t('video_url'), m("input", {
      className: "FormControl",
      value: l.video_url || '',
      oninput: e => l.video_url = e.target.value
    })) : m("label", {
      className: "MarketplaceAdmin-fullRow"
    }, this.t('video_file'), m("div", {
      className: "MarketplaceAdmin-uploadRow"
    }, m("span", null, l.has_file ? l.original_filename || this.t('has_file') : this.t('no_file')), m("input", {
      type: "file",
      accept: "video/mp4,video/webm",
      onchange: e => this.onPickVideo(l, e)
    }), this.uploadingFor === l.id && m("span", {
      className: "MarketplaceAdmin-progress"
    }, this.uploadProgress, "%"), l.has_file && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--danger Button--small",
      icon: "fas fa-trash",
      loading: this.removingVideoFor === l.id,
      onclick: () => this.deleteVideo(l)
    }, this.t('remove_video')))), m("label", null, this.t('lesson_duration'), m("input", {
      className: "FormControl",
      type: "number",
      value: l.duration_seconds,
      oninput: e => l.duration_seconds = Number(e.target.value)
    })), m("label", {
      className: "MarketplaceAdmin-checkbox"
    }, m("input", {
      type: "checkbox",
      checked: l.is_preview,
      onchange: e => l.is_preview = e.target.checked
    }), this.t('lesson_preview'))), m("div", {
      className: "MarketplaceAdmin-lessonActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-save",
      onclick: () => this.saveLesson(l)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-trash",
      onclick: () => this.deleteLesson(l)
    })));
  }
  onsubmit(e) {
    e.preventDefault();
    this.save();
  }
  async save() {
    if (!this.course || this.saving) return;
    this.saving = true;
    m.redraw();
    const c = this.course;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/courses/".concat(c.id), {
        title: c.title,
        overview: c.overview,
        intro_video_url: c.intro_video_url,
        active: c.active,
        unlock_threshold_pct: c.unlock_threshold_pct,
        heartbeat_interval: c.heartbeat_interval
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      this.attrs.onSaved();
      this.hide();
    } catch (e) {
      this.saving = false;
      m.redraw();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    }
  }
  async createProduct() {
    if (!this.course || this.creatingProduct) return;
    this.creatingProduct = true;
    m.redraw();
    try {
      const price = this.newProductPrice.trim() ? Number(this.newProductPrice) : 0;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/courses/".concat(this.course.id, "/product"), {
        price
      });
      this.newProductPrice = '';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('product_created'));
      this.attrs.onSaved();
      await this.loadDetail();
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'save_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('err_' + code, {
        fallback: this.t('save_failed')
      }));
    } finally {
      this.creatingProduct = false;
      m.redraw();
    }
  }
  async addLesson() {
    if (!this.course || !this.newLesson.title) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/courses/".concat(this.course.id, "/lessons"), {
        title: this.newLesson.title,
        source: this.newLesson.source,
        video_url: this.newLesson.video_url,
        is_preview: this.newLesson.is_preview
      });
      this.newLesson = {
        title: '',
        source: 'embed',
        video_url: '',
        is_preview: false
      };
      this.attrs.onSaved();
      await this.loadDetail();
    } catch (e) {
      var _e$response2;
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'save_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('err_' + code, {
        fallback: this.t('save_failed')
      }));
    }
  }
  async saveLesson(lesson) {
    if (!this.course) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/courses/".concat(this.course.id, "/lessons/").concat(lesson.id), {
        title: lesson.title,
        description: lesson.description,
        position: lesson.position,
        source: lesson.source,
        video_url: lesson.video_url,
        is_preview: lesson.is_preview,
        duration_seconds: lesson.duration_seconds
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
    } catch (e) {
      var _e$response3;
      const code = (e == null || (_e$response3 = e.response) == null ? void 0 : _e$response3.error) || 'save_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('err_' + code, {
        fallback: this.t('save_failed')
      }));
    }
  }
  async deleteLesson(lesson) {
    if (!this.course) return;
    if (!confirm(this.t('confirm_delete_lesson'))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/courses/".concat(this.course.id, "/lessons/").concat(lesson.id));
      await this.loadDetail();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('delete_failed'));
    }
  }
  onPickVideo(lesson, e) {
    var _input$files;
    const input = e.target;
    const file = (_input$files = input.files) == null ? void 0 : _input$files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const duration = probe.duration && isFinite(probe.duration) ? probe.duration : 0;
      URL.revokeObjectURL(url);
      this.uploadVideo(lesson, file, duration);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      this.uploadVideo(lesson, file, 0);
    };
    probe.src = url;
  }
  uploadVideo(lesson, file, durationSeconds) {
    if (!this.course) return;
    this.uploadingFor = lesson.id;
    this.uploadProgress = 0;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('duration_seconds', String(Math.round(durationSeconds || lesson.duration_seconds || 0)));
    const xhr = new XMLHttpRequest();
    xhr.open('POST', flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/admin/courses/".concat(this.course.id, "/lessons/").concat(lesson.id, "/video"));
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-CSRF-Token', (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken);
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) {
        this.uploadProgress = Math.round(e.loaded / e.total * 100);
        m.redraw();
      }
    };
    xhr.onload = () => {
      this.uploadingFor = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'success'
        }, this.t('video_uploaded'));
        this.loadDetail();
      } else {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'error'
        }, this.t('video_upload_failed'));
        m.redraw();
      }
    };
    xhr.onerror = () => {
      this.uploadingFor = null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('video_upload_failed'));
      m.redraw();
    };
    xhr.send(fd);
  }
  async deleteVideo(lesson) {
    if (!this.course) return;
    if (!confirm(this.t('remove_video_confirm'))) return;
    this.removingVideoFor = lesson.id;
    m.redraw();
    try {
      await flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().request({
        method: 'DELETE',
        url: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/admin/courses/".concat(this.course.id, "/lessons/").concat(lesson.id, "/video")
      });
      lesson.has_file = false;
      lesson.original_filename = null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('video_removed'));
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('video_remove_failed'));
    } finally {
      this.removingVideoFor = null;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/CourseFormModal', CourseFormModal);

/***/ },

/***/ "./src/admin/components/MarketplaceAdminPage.tsx"
/*!*******************************************************!*\
  !*** ./src/admin/components/MarketplaceAdminPage.tsx ***!
  \*******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ MarketplaceAdminPage)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_admin_components_ExtensionPage__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/components/ExtensionPage */ "flarum/admin/components/ExtensionPage");
/* harmony import */ var flarum_admin_components_ExtensionPage__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_components_ExtensionPage__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _AdminNav__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./AdminNav */ "./src/admin/components/AdminNav.tsx");
/* harmony import */ var _hiddenTabs__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../hiddenTabs */ "./src/admin/hiddenTabs.ts");
/* harmony import */ var _views_DashboardView__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./views/DashboardView */ "./src/admin/components/views/DashboardView.tsx");
/* harmony import */ var _views_ProductsView__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./views/ProductsView */ "./src/admin/components/views/ProductsView.tsx");
/* harmony import */ var _views_CoursesView__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./views/CoursesView */ "./src/admin/components/views/CoursesView.tsx");
/* harmony import */ var _views_BooksView__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./views/BooksView */ "./src/admin/components/views/BooksView.tsx");
/* harmony import */ var _views_SellersView__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ./views/SellersView */ "./src/admin/components/views/SellersView.tsx");
/* harmony import */ var _views_SellerReviewsView__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ./views/SellerReviewsView */ "./src/admin/components/views/SellerReviewsView.tsx");
/* harmony import */ var _views_PayoutsView__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ./views/PayoutsView */ "./src/admin/components/views/PayoutsView.tsx");
/* harmony import */ var _views_PlansView__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./views/PlansView */ "./src/admin/components/views/PlansView.tsx");
/* harmony import */ var _views_OrdersView__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ./views/OrdersView */ "./src/admin/components/views/OrdersView.tsx");
/* harmony import */ var _views_OrderDetailView__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! ./views/OrderDetailView */ "./src/admin/components/views/OrderDetailView.tsx");
/* harmony import */ var _views_ManualActivationsView__WEBPACK_IMPORTED_MODULE_15__ = __webpack_require__(/*! ./views/ManualActivationsView */ "./src/admin/components/views/ManualActivationsView.tsx");
/* harmony import */ var _views_SubscriptionsView__WEBPACK_IMPORTED_MODULE_16__ = __webpack_require__(/*! ./views/SubscriptionsView */ "./src/admin/components/views/SubscriptionsView.tsx");
/* harmony import */ var _views_PackagesView__WEBPACK_IMPORTED_MODULE_17__ = __webpack_require__(/*! ./views/PackagesView */ "./src/admin/components/views/PackagesView.tsx");
/* harmony import */ var _views_CustomersView__WEBPACK_IMPORTED_MODULE_18__ = __webpack_require__(/*! ./views/CustomersView */ "./src/admin/components/views/CustomersView.tsx");
/* harmony import */ var _views_ProductReportsView__WEBPACK_IMPORTED_MODULE_19__ = __webpack_require__(/*! ./views/ProductReportsView */ "./src/admin/components/views/ProductReportsView.tsx");
/* harmony import */ var _views_CollectionsView__WEBPACK_IMPORTED_MODULE_20__ = __webpack_require__(/*! ./views/CollectionsView */ "./src/admin/components/views/CollectionsView.tsx");
/* harmony import */ var _views_CouponsView__WEBPACK_IMPORTED_MODULE_21__ = __webpack_require__(/*! ./views/CouponsView */ "./src/admin/components/views/CouponsView.tsx");
/* harmony import */ var _views_GiftCardsView__WEBPACK_IMPORTED_MODULE_22__ = __webpack_require__(/*! ./views/GiftCardsView */ "./src/admin/components/views/GiftCardsView.tsx");
/* harmony import */ var _views_BundlesView__WEBPACK_IMPORTED_MODULE_23__ = __webpack_require__(/*! ./views/BundlesView */ "./src/admin/components/views/BundlesView.tsx");
/* harmony import */ var _views_SettingsView__WEBPACK_IMPORTED_MODULE_24__ = __webpack_require__(/*! ./views/SettingsView */ "./src/admin/components/views/SettingsView.tsx");

























const THEME_STORAGE_KEY = 'marketplace_admin_theme';
const THEME_BODY_CLASS = 'MarketplaceAdmin--dark';
function applyTheme(theme) {
  if (theme === 'dark') {
    document.body.classList.add(THEME_BODY_CLASS);
  } else {
    document.body.classList.remove(THEME_BODY_CLASS);
  }
}
function readStoredTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch (_unused) {
    return 'light';
  }
}
function writeStoredTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (_unused2) {
    /* storage disabled */
  }
}
class MarketplaceAdminPage extends (flarum_admin_components_ExtensionPage__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "theme", 'light');
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.theme = readStoredTheme();
    applyTheme(this.theme);
  }
  onremove(vnode) {
    var _super$onremove;
    (_super$onremove = super.onremove) == null || _super$onremove.call(this, vnode);
    applyTheme('light');
  }
  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    applyTheme(this.theme);
    writeStoredTheme(this.theme);
  }
  renderThemeToggle() {
    const next = this.theme === 'dark' ? 'light' : 'dark';
    const title = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.theme.switch_to_' + next);
    return m("button", {
      type: "button",
      className: "MarketplaceAdmin-themeToggle",
      title: title,
      "aria-label": title,
      onclick: () => this.toggleTheme()
    }, m("i", {
      className: this.theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon'
    }));
  }
  content() {
    let tab = m.route.param('tab') || 'dashboard';

    // Recurso desligado nas Configurações: acesso direto via ?tab cai no
    // dashboard (o nav já esconde a aba). Mesma ideia do kill-switch de
    // vendedores, agora geral (cursos, livros, planos, composer).
    if ((0,_hiddenTabs__WEBPACK_IMPORTED_MODULE_4__.hiddenAdminTabs)().has(tab)) {
      tab = 'dashboard';
    }
    let child;
    switch (tab) {
      case 'products':
        child = m(_views_ProductsView__WEBPACK_IMPORTED_MODULE_6__["default"], {
          page: this
        });
        break;
      case 'pool':
        child = m(_views_ProductsView__WEBPACK_IMPORTED_MODULE_6__["default"], {
          page: this
        });
        break;
      case 'packages':
        child = m(_views_PackagesView__WEBPACK_IMPORTED_MODULE_17__["default"], {
          page: this
        });
        break;
      case 'licenses':
        child = m(_views_PackagesView__WEBPACK_IMPORTED_MODULE_17__["default"], {
          page: this
        });
        break;
      case 'categories':
        child = m(_views_ProductsView__WEBPACK_IMPORTED_MODULE_6__["default"], {
          page: this
        });
        break;
      case 'orders':
        child = m.route.param('order') ? m(_views_OrderDetailView__WEBPACK_IMPORTED_MODULE_14__["default"], {
          page: this,
          orderId: Number(m.route.param('order'))
        }) : m(_views_OrdersView__WEBPACK_IMPORTED_MODULE_13__["default"], {
          page: this
        });
        break;
      case 'manual-activations':
        child = m(_views_ManualActivationsView__WEBPACK_IMPORTED_MODULE_15__["default"], {
          page: this
        });
        break;
      case 'subscriptions':
        child = m(_views_SubscriptionsView__WEBPACK_IMPORTED_MODULE_16__["default"], {
          page: this
        });
        break;
      case 'plans':
        child = m(_views_PlansView__WEBPACK_IMPORTED_MODULE_12__["default"], {
          page: this
        });
        break;
      case 'customers':
        child = m(_views_CustomersView__WEBPACK_IMPORTED_MODULE_18__["default"], {
          page: this
        });
        break;
      case 'product-reports':
        child = m(_views_ProductReportsView__WEBPACK_IMPORTED_MODULE_19__["default"], {
          page: this
        });
        break;
      case 'collections':
        child = m(_views_CollectionsView__WEBPACK_IMPORTED_MODULE_20__["default"], {
          page: this
        });
        break;
      case 'coupons':
        child = m(_views_CouponsView__WEBPACK_IMPORTED_MODULE_21__["default"], {
          page: this
        });
        break;
      case 'gift-cards':
        child = m(_views_GiftCardsView__WEBPACK_IMPORTED_MODULE_22__["default"], {
          page: this
        });
        break;
      case 'bundles':
        child = m(_views_BundlesView__WEBPACK_IMPORTED_MODULE_23__["default"], {
          page: this
        });
        break;
      case 'courses':
        child = m(_views_CoursesView__WEBPACK_IMPORTED_MODULE_7__["default"], {
          page: this
        });
        break;
      case 'books':
        child = m(_views_BooksView__WEBPACK_IMPORTED_MODULE_8__["default"], {
          page: this
        });
        break;
      case 'sellers':
        child = m(_views_SellersView__WEBPACK_IMPORTED_MODULE_9__["default"], {
          page: this
        });
        break;
      case 'seller-reviews':
        child = m(_views_SellerReviewsView__WEBPACK_IMPORTED_MODULE_10__["default"], {
          page: this
        });
        break;
      case 'payouts':
        child = m(_views_PayoutsView__WEBPACK_IMPORTED_MODULE_11__["default"], {
          page: this
        });
        break;
      case 'settings':
        child = m(_views_SettingsView__WEBPACK_IMPORTED_MODULE_24__["default"], {
          page: this
        });
        break;
      default:
        child = m(_views_DashboardView__WEBPACK_IMPORTED_MODULE_5__["default"], {
          page: this
        });
    }
    return m("div", {
      className: "MarketplaceAdmin MarketplaceAdminPage"
    }, (0,_AdminNav__WEBPACK_IMPORTED_MODULE_3__["default"])(tab, this.renderThemeToggle()), m("div", {
      className: "MarketplaceAdmin-body"
    }, child));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/MarketplaceAdminPage', MarketplaceAdminPage);

/***/ },

/***/ "./src/admin/components/PlanFormModal.tsx"
/*!************************************************!*\
  !*** ./src/admin/components/PlanFormModal.tsx ***!
  \************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlanFormModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");





const WEBHOOK_EVENTS = ['activated', 'cancelled', 'renewed', 'payment_failed', 'expiring_soon'];
/**
 * Modal dedicado de plano (tier), enxuto e independente do ProductFormModal.
 * Um plano e um produto digital que concede um ou mais grupos do Flarum e/ou
 * dispara um webhook (assinado por HMAC, com allowlist de eventos). So expoe os
 * campos do plano: nome, preco, ciclo, descricao, beneficios, grupos
 * concedidos, webhook (url + segredo + eventos) e ativo.
 */
class PlanFormModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "form", {
      name: '',
      price: 0,
      price_yearly: null,
      billing_cycle: 'monthly',
      description: '',
      features: '',
      plan_group_ids: [],
      plan_webhook_url: '',
      plan_webhook_secret: '',
      plan_webhook_events: [],
      plan_notify: false,
      plan_notify_admin: false,
      plan_email_subject: '',
      plan_email_body: '',
      plan_expiry_reminder_days: null,
      plan_welcome_discussion: false,
      plan_welcome_title: '',
      plan_welcome_body: '',
      plan_welcome_tag_id: null,
      plan_welcome_dm: '',
      plan_grants_product_ids: [],
      plan_grants_bundle_id: null,
      active: true
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "groups", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "tags", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "products", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "bundles", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
  }
  oninit(vnode) {
    super.oninit(vnode);
    const p = this.attrs.plan;
    if (p) {
      // Grupos: prefere a lista nova (plan_group_ids); cai no legado single
      // (grants_group_id) quando só ele estiver definido.
      let groupIds = Array.isArray(p.plan_group_ids) ? p.plan_group_ids.map(g => Number(g)).filter(g => g > 0) : [];
      if (groupIds.length === 0 && p.grants_group_id) {
        const legacy = Number(p.grants_group_id);
        if (legacy > 0) groupIds = [legacy];
      }
      const events = Array.isArray(p.plan_webhook_events) ? p.plan_webhook_events.filter(e => WEBHOOK_EVENTS.includes(e)) : [];
      this.form = {
        name: p.name || '',
        price: Number(p.price) || 0,
        price_yearly: p.price_yearly != null && p.price_yearly !== '' ? Number(p.price_yearly) : null,
        billing_cycle: ['one_time', 'monthly', 'yearly'].includes(p.billing_cycle) ? p.billing_cycle : 'monthly',
        description: p.description || '',
        features: p.features || '',
        plan_group_ids: groupIds,
        plan_webhook_url: p.plan_webhook_url || '',
        plan_webhook_secret: p.plan_webhook_secret || '',
        plan_webhook_events: events,
        plan_notify: !!p.plan_notify,
        plan_notify_admin: !!p.plan_notify_admin,
        plan_email_subject: p.plan_email_subject || '',
        plan_email_body: p.plan_email_body || '',
        plan_expiry_reminder_days: p.plan_expiry_reminder_days != null && p.plan_expiry_reminder_days !== '' ? Number(p.plan_expiry_reminder_days) : null,
        plan_welcome_discussion: !!p.plan_welcome_discussion,
        plan_welcome_title: p.plan_welcome_title || '',
        plan_welcome_body: p.plan_welcome_body || '',
        plan_welcome_tag_id: p.plan_welcome_tag_id != null && p.plan_welcome_tag_id !== '' ? Number(p.plan_welcome_tag_id) : null,
        plan_welcome_dm: p.plan_welcome_dm || '',
        plan_grants_product_ids: Array.isArray(p.plan_grants_product_ids) ? p.plan_grants_product_ids.map(g => Number(g)).filter(g => g > 0) : [],
        plan_grants_bundle_id: p.plan_grants_bundle_id != null && p.plan_grants_bundle_id !== '' ? Number(p.plan_grants_bundle_id) : null,
        active: p.active === undefined ? true : !!p.active
      };
    }
    this.loadGroups();
    this.loadTags();
    this.loadGrantOptions();
  }
  async loadGroups() {
    try {
      const groups = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().store.find('groups');
      this.groups = (groups || []).filter(g => Number(g.id()) !== 2).map(g => ({
        id: Number(g.id()),
        nameSingular: g.nameSingular()
      }));
      m.redraw();
    } catch (_unused) {
      this.groups = [];
    }
  }

  /**
   * Carrega as tags do flarum/tags para o select da discussao de boas-vindas.
   * Best-effort: quando a extensao nao esta instalada o endpoint falha e cai no
   * input numerico de id manual. So tags primarias (sem pai) servem de tag
   * principal de uma discussao.
   */
  async loadTags() {
    try {
      const tags = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().store.find('tags');
      this.tags = (tags || []).filter(tag => !tag.isChild || !tag.isChild()).map(tag => ({
        id: Number(tag.id()),
        name: tag.name()
      }));
      m.redraw();
    } catch (_unused2) {
      this.tags = [];
    }
  }

  /**
   * Carrega produtos e bundles do admin para os seletores de "Produtos incluídos
   * no plano". Best-effort: falha de rede deixa as listas vazias e a seção cai
   * num aviso de "nenhum produto".
   */
  async loadGrantOptions() {
    try {
      const res = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/products?limit=500');
      const rows = (res == null ? void 0 : res.data) || [];
      this.products = rows.map(p => ({
        id: Number(p.id),
        name: String(p.name),
        type: String(p.type || '')
      }));
    } catch (_unused3) {
      this.products = [];
    }
    try {
      const res = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/bundles');
      const rows = (res == null ? void 0 : res.data) || [];
      this.bundles = rows.map(b => ({
        id: Number(b.id),
        name: String(b.name)
      }));
    } catch (_unused4) {
      this.bundles = [];
    }
    m.redraw();
  }
  toggleGrantProduct(id, on) {
    if (on) {
      if (!this.form.plan_grants_product_ids.includes(id)) this.form.plan_grants_product_ids.push(id);
    } else {
      this.form.plan_grants_product_ids = this.form.plan_grants_product_ids.filter(p => p !== id);
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.plans.' + k, vars);
  }

  /**
   * Tokens que o admin pode usar nos textos de e-mail/discussao/DM. Passados como
   * params do ICU para que o translator renderize o nome literal ({plano},
   * {usuario}) em vez de {undefined} — o placeholder do locale e o proprio token.
   */
  tokenVars() {
    return {
      plano: '{plano}',
      usuario: '{usuario}'
    };
  }
  toggleGroup(id, on) {
    if (on) {
      if (!this.form.plan_group_ids.includes(id)) this.form.plan_group_ids.push(id);
    } else {
      this.form.plan_group_ids = this.form.plan_group_ids.filter(g => g !== id);
    }
  }
  toggleEvent(ev, on) {
    if (on) {
      if (!this.form.plan_webhook_events.includes(ev)) this.form.plan_webhook_events.push(ev);
    } else {
      this.form.plan_webhook_events = this.form.plan_webhook_events.filter(e => e !== ev);
    }
  }
  generateSecret() {
    const bytes = new Uint8Array(24);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    this.form.plan_webhook_secret = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    m.redraw();
  }
  className() {
    return 'Modal--medium MpAdminModal MpAdminModal--md PlanFormModal';
  }
  title() {
    return this.attrs.plan ? this.t('edit') : this.t('new');
  }
  content() {
    var _this$form$price_year, _this$form$plan_grant, _this$form$plan_expir, _this$form$plan_welco, _this$form$plan_welco2;
    return m("div", {
      className: "MpAdminModal-inner"
    }, m("div", {
      className: "Modal-body"
    }, m("div", {
      className: "MpForm"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('form_name')), m("input", {
      className: "FormControl",
      value: this.form.name,
      oninput: e => this.form.name = e.target.value
    })), m("div", {
      className: "Form-group",
      style: {
        display: 'flex',
        gap: '12px'
      }
    }, m("div", {
      style: {
        flex: 1
      }
    }, m("label", null, this.t('form_price')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      value: this.form.price,
      oninput: e => this.form.price = Number(e.target.value)
    })), m("div", {
      style: {
        flex: 1
      }
    }, m("label", null, this.t('form_cycle')), m("select", {
      className: "FormControl",
      value: this.form.billing_cycle,
      onchange: e => this.form.billing_cycle = e.target.value
    }, m("option", {
      value: "monthly"
    }, this.t('cycle_monthly')), m("option", {
      value: "yearly"
    }, this.t('cycle_yearly')), m("option", {
      value: "one_time"
    }, this.t('cycle_one_time'))))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('form_price_yearly')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "0.01",
      placeholder: "0",
      value: (_this$form$price_year = this.form.price_yearly) != null ? _this$form$price_year : '',
      oninput: e => {
        const v = e.target.value;
        this.form.price_yearly = v === '' ? null : Number(v);
      }
    }), m("p", {
      className: "helpText"
    }, this.t('form_price_yearly_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('form_description')), m("textarea", {
      className: "FormControl",
      rows: 2,
      value: this.form.description,
      oninput: e => this.form.description = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('form_features')), m("textarea", {
      className: "FormControl",
      rows: 3,
      value: this.form.features,
      oninput: e => this.form.features = e.target.value
    }), m("p", {
      className: "helpText"
    }, this.t('form_features_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('groups_label')), m("div", {
      className: "PlanFormModal-groups"
    }, this.groups.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('plan_no_group')) : this.groups.map(g => m("label", {
      key: g.id,
      style: {
        display: 'block'
      }
    }, m("input", {
      type: "checkbox",
      checked: this.form.plan_group_ids.includes(g.id),
      onchange: e => this.toggleGroup(g.id, e.target.checked)
    }), ' ', g.nameSingular))), m("p", {
      className: "helpText"
    }, this.t('groups_hint'))), m("fieldset", {
      className: "Form-group"
    }, m("legend", null, this.t('grants_section')), m("p", {
      className: "helpText"
    }, this.t('grants_hint')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('grants_products_label')), m("div", {
      className: "PlanFormModal-groups"
    }, this.products.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('grants_no_products')) : this.products.map(p => m("label", {
      key: p.id,
      style: {
        display: 'block'
      }
    }, m("input", {
      type: "checkbox",
      checked: this.form.plan_grants_product_ids.includes(p.id),
      onchange: e => this.toggleGrantProduct(p.id, e.target.checked)
    }), ' ', p.name)))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('grants_bundle_label')), m("select", {
      className: "FormControl",
      value: (_this$form$plan_grant = this.form.plan_grants_bundle_id) != null ? _this$form$plan_grant : '',
      onchange: e => {
        const v = e.target.value;
        this.form.plan_grants_bundle_id = v === '' ? null : Number(v);
      }
    }, [m("option", {
      key: "__none",
      value: ""
    }, this.t('grants_bundle_none')), ...this.bundles.map(b => m("option", {
      key: b.id,
      value: String(b.id)
    }, b.name))]), m("p", {
      className: "helpText"
    }, this.t('grants_bundle_hint')))), m("fieldset", {
      className: "Form-group"
    }, m("legend", null, this.t('webhook_section')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('form_webhook')), m("input", {
      className: "FormControl",
      type: "url",
      placeholder: "https://exemplo.com/webhook",
      value: this.form.plan_webhook_url,
      oninput: e => this.form.plan_webhook_url = e.target.value
    }), m("p", {
      className: "helpText"
    }, this.t('form_webhook_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('webhook_secret_label')), m("div", {
      style: {
        display: 'flex',
        gap: '8px'
      }
    }, m("input", {
      className: "FormControl",
      maxlength: 120,
      style: {
        flex: 1
      },
      value: this.form.plan_webhook_secret,
      oninput: e => this.form.plan_webhook_secret = e.target.value
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      type: "button",
      onclick: () => this.generateSecret()
    }, this.t('webhook_secret_generate'))), m("p", {
      className: "helpText"
    }, this.t('webhook_secret_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('webhook_events_label')), WEBHOOK_EVENTS.map(ev => m("label", {
      key: ev,
      style: {
        display: 'block'
      }
    }, m("input", {
      type: "checkbox",
      checked: this.form.plan_webhook_events.includes(ev),
      onchange: e => this.toggleEvent(ev, e.target.checked)
    }), ' ', this.t('webhook_event_' + ev))), m("p", {
      className: "helpText"
    }, this.t('webhook_events_hint')))), m("div", {
      className: "Form-group"
    }, m("label", null, m("input", {
      type: "checkbox",
      checked: this.form.plan_notify,
      onchange: e => this.form.plan_notify = e.target.checked
    }), ' ', this.t('notify_label')), m("p", {
      className: "helpText"
    }, this.t('notify_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, m("input", {
      type: "checkbox",
      checked: this.form.plan_notify_admin,
      onchange: e => this.form.plan_notify_admin = e.target.checked
    }), ' ', this.t('notify_admin_label')), m("p", {
      className: "helpText"
    }, this.t('notify_admin_hint'))), m("fieldset", {
      className: "Form-group"
    }, m("legend", null, this.t('email_section')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('email_subject_label')), m("input", {
      className: "FormControl",
      maxlength: 150,
      value: this.form.plan_email_subject,
      oninput: e => this.form.plan_email_subject = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('email_body_label')), m("textarea", {
      className: "FormControl",
      rows: 4,
      maxlength: 5000,
      value: this.form.plan_email_body,
      oninput: e => this.form.plan_email_body = e.target.value
    }), m("p", {
      className: "helpText"
    }, this.t('email_hint', this.tokenVars())))), m("fieldset", {
      className: "Form-group"
    }, m("legend", null, this.t('automation_section')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('expiry_reminder_days_label')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      max: "365",
      step: "1",
      placeholder: "0",
      value: (_this$form$plan_expir = this.form.plan_expiry_reminder_days) != null ? _this$form$plan_expir : '',
      oninput: e => {
        const v = e.target.value;
        this.form.plan_expiry_reminder_days = v === '' ? null : Number(v);
      }
    }), m("p", {
      className: "helpText"
    }, this.t('expiry_reminder_days_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, m("input", {
      type: "checkbox",
      checked: this.form.plan_welcome_discussion,
      onchange: e => this.form.plan_welcome_discussion = e.target.checked
    }), ' ', this.t('welcome_discussion_label')), m("p", {
      className: "helpText"
    }, this.t('welcome_discussion_hint'))), this.form.plan_welcome_discussion ? m("div", null, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('welcome_title_label')), m("input", {
      className: "FormControl",
      maxlength: 200,
      value: this.form.plan_welcome_title,
      oninput: e => this.form.plan_welcome_title = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('welcome_body_label')), m("textarea", {
      className: "FormControl",
      rows: 4,
      maxlength: 5000,
      value: this.form.plan_welcome_body,
      oninput: e => this.form.plan_welcome_body = e.target.value
    }), m("p", {
      className: "helpText"
    }, this.t('welcome_body_hint', this.tokenVars()))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('welcome_tag_label')), this.tags.length > 0 ? m("select", {
      className: "FormControl",
      value: (_this$form$plan_welco = this.form.plan_welcome_tag_id) != null ? _this$form$plan_welco : '',
      onchange: e => {
        const v = e.target.value;
        this.form.plan_welcome_tag_id = v === '' ? null : Number(v);
      }
    }, [m("option", {
      key: "__none",
      value: ""
    }, this.t('welcome_tag_none')), ...this.tags.map(tag => m("option", {
      key: tag.id,
      value: String(tag.id)
    }, tag.name))]) : m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: "1",
      placeholder: "0",
      value: (_this$form$plan_welco2 = this.form.plan_welcome_tag_id) != null ? _this$form$plan_welco2 : '',
      oninput: e => {
        const v = e.target.value;
        this.form.plan_welcome_tag_id = v === '' ? null : Number(v);
      }
    }), m("p", {
      className: "helpText"
    }, this.t('welcome_tag_hint')))) : null, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('welcome_dm_label')), m("textarea", {
      className: "FormControl",
      rows: 3,
      maxlength: 5000,
      value: this.form.plan_welcome_dm,
      oninput: e => this.form.plan_welcome_dm = e.target.value
    }), m("p", {
      className: "helpText"
    }, this.t('welcome_dm_hint', this.tokenVars())))), m("div", {
      className: "Form-group"
    }, m("label", null, m("input", {
      type: "checkbox",
      checked: this.form.active,
      onchange: e => this.form.active = e.target.checked
    }), ' ', this.t('form_active')), m("p", {
      className: "helpText"
    }, this.t('form_active_hint'))))), m("div", {
      className: "MpAdminModal-footer"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => this.hide()
    }, this.t('cancel') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-check",
      loading: this.saving,
      disabled: !this.form.name.trim(),
      onclick: () => this.save()
    }, this.t('form_save'))));
  }
  onsubmit(e) {
    e.preventDefault();
    this.save();
  }
  async save() {
    if (this.saving || !this.form.name.trim()) return;
    this.saving = true;
    m.redraw();
    const payload = {
      name: this.form.name.trim(),
      type: 'digital',
      visibility: 'public',
      is_plan: true,
      price: this.form.price,
      price_yearly: this.form.price_yearly,
      billing_cycle: this.form.billing_cycle,
      description: this.form.description,
      features: this.form.features,
      // Migramos o single legado para a lista; zera grants_group_id para nao
      // conceder o grupo duas vezes pela mesma fonte.
      grants_group_id: null,
      plan_group_ids: this.form.plan_group_ids,
      plan_webhook_url: this.form.plan_webhook_url,
      plan_webhook_secret: this.form.plan_webhook_secret,
      plan_webhook_events: this.form.plan_webhook_events,
      plan_notify: this.form.plan_notify,
      plan_notify_admin: this.form.plan_notify_admin,
      plan_email_subject: this.form.plan_email_subject,
      plan_email_body: this.form.plan_email_body,
      plan_expiry_reminder_days: this.form.plan_expiry_reminder_days,
      plan_welcome_discussion: this.form.plan_welcome_discussion,
      plan_welcome_title: this.form.plan_welcome_title,
      plan_welcome_body: this.form.plan_welcome_body,
      plan_welcome_tag_id: this.form.plan_welcome_tag_id,
      plan_welcome_dm: this.form.plan_welcome_dm,
      plan_grants_product_ids: this.form.plan_grants_product_ids,
      plan_grants_bundle_id: this.form.plan_grants_bundle_id,
      active: this.form.active
    };
    try {
      var _this$attrs$plan;
      const id = (_this$attrs$plan = this.attrs.plan) == null ? void 0 : _this$attrs$plan.id;
      if (id) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/products/".concat(id), payload);
      } else {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/products', payload);
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      this.attrs.onSaved();
      this.hide();
    } catch (e) {
      this.saving = false;
      m.redraw();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_error'));
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/PlanFormModal', PlanFormModal);

/***/ },

/***/ "./src/admin/components/ProductFormModal.tsx"
/*!***************************************************!*\
  !*** ./src/admin/components/ProductFormModal.tsx ***!
  \***************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductFormModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_toArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/toArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");


function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }






/** Categoria mínima necessária no select; campos extras vêm livres do backend. */

/**
 * Shape do produto recebido em `attrs.product` (edição) — qualquer campo extra
 * do backend é tolerado via `[key: string]: unknown`. Mantemos só o que a modal
 * realmente lê para preservar autocomplete sem brigar com a API.
 */

/** 'book' é açúcar de UI para um produto digital ligado a um livro. */

/** Estado do formulário do modal; espelha os campos do `products` no backend. */

class ProductFormModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_3___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "form", {
      name: '',
      category_id: 0,
      price: 0,
      shipping_cost: 0,
      stock: 0,
      type: 'physical',
      description: '',
      features: '',
      active: true,
      is_open_source: false,
      featured: false,
      tags: '',
      is_saas: false,
      unique_per_buyer: false,
      manual_activation: false,
      version: '',
      changelog: '',
      package_name: '',
      course_id: null,
      discussion_id: null,
      book_authors: '',
      book_format: 'ebook',
      book_language: '',
      github_repo: '',
      github_permission: 'pull',
      billing_cycle: 'one_time',
      stripe_price_id: '',
      price_yearly: null,
      extended_price: null,
      sale_price: null,
      sale_starts_at: null,
      sale_ends_at: null,
      stripe_price_id_yearly: '',
      screenshots: [],
      visibility: 'public',
      grants_group_id: null,
      plan_premium_bump: false,
      plan_webhook_url: ''
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "groups", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "groupsLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "deletingFile", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "activationFields", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "activationFieldsLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actFieldsSaving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "versionsLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "versions", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "editingVersion", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "editingChangelog", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "digitalFile", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "imageFile", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "imagePreview", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "downloadLimit", 5);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "composerEnabled", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "activeTab", 'basic');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "dragOver", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "assetsPool", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "assetsLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "poolUploading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "poolFiles", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "courses", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "importingGithub", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubRepos", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubReposLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubReposLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "actImageUploadingFieldIdx", null);
  }
  oninit(vnode) {
    super.oninit(vnode);
    if (this.attrs.product) {
      var _ref;
      Object.assign(this.form, this.attrs.product);
      this.form.tags = (_ref = this.attrs.product.tags_text) != null ? _ref : '';
      this.downloadLimit = Number(this.attrs.product.download_limit) || 5;
      this.composerEnabled = !!this.attrs.product.package_name;
      // Produto com book_id é, na UI, do tipo "Livro" (digital por baixo).
      if (this.attrs.product.book_id) {
        this.form.type = 'book';
        const book = this.attrs.product.book;
        this.form.book_authors = (book == null ? void 0 : book.authors) || '';
        this.form.book_format = (book == null ? void 0 : book.format) || 'ebook';
        this.form.book_language = (book == null ? void 0 : book.language) || '';
      }
    } else if (this.attrs.categories.length) {
      this.form.category_id = this.attrs.categories[0].id;
    }
    this.loadCourses();
    this.loadGroups();
  }
  async loadCourses() {
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/courses');
      this.courses = ((_r$data = r.data) != null ? _r$data : []).map(c => ({
        id: c.id,
        title: c.title
      }));
      m.redraw();
    } catch (_unused) {
      this.courses = [];
    }
  }
  async loadGroups() {
    try {
      const groups = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().store.find('groups');
      this.groups = (groups || []).filter(g => Number(g.id()) !== 2).map(g => ({
        id: Number(g.id()),
        nameSingular: g.nameSingular()
      }));
      this.groupsLoaded = true;
      m.redraw();
    } catch (_unused2) {
      this.groups = [];
      this.groupsLoaded = true;
    }
  }
  className() {
    return 'Modal--large MarketplaceProductModal';
  }
  title() {
    return this.attrs.product ? flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.edit') : flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.new');
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.' + k, vars);
  }

  /**
   * Visibilidade dinâmica das abas, baseada nas características do produto:
   *  - Básico/Mídia/Faturamento: sempre visíveis
   *  - Entrega: digital (sem ser SÓ pool) ou serviço — entrega tradicional
   *    (arquivo único, composer). Se o produto é APENAS pool, não há
   *    "entrega tradicional", então some.
   *  - Pool: só digital com toggle unique_per_buyer ligado (ou prestes a ligar)
   *  - Versões: só faz sentido pra pacotes Composer (que têm histórico de
   *    versões). Digital sem package_name não usa esse fluxo.
   */
  tabVisibility() {
    // Livro é digital por baixo: herda entrega/pool, mais a aba "Livro".
    const isBook = this.form.type === 'book';
    const isDigital = this.form.type === 'digital' || isBook;
    const isService = this.form.type === 'service';
    const isCourse = this.form.type === 'course';
    const isPool = isDigital && !!this.form.unique_per_buyer;
    const isComposer = isDigital && !!this.form.package_name;
    return {
      isDigital,
      isService,
      isCourse,
      isBook,
      isPool,
      isComposer,
      // Entrega: digital/livro regular (não-pool) ou serviço. Pool puro e curso não usam.
      showDelivery: isDigital && !isPool || isService,
      // Pool: só pra produto digital/livro
      showPool: isDigital,
      // Versões: só pra pacote Composer (versionamento só faz sentido aí)
      showVersions: isComposer && !isPool,
      // Curso: aba dedicada para vincular o conteúdo do curso
      showCourse: isCourse,
      // Livro: aba dedicada com os metadados do livro
      showBook: isBook
    };
  }
  content() {
    const v = this.tabVisibility();
    return [this.renderTabs(), m("div", {
      key: "panel"
    }, this.activeTab === 'basic' && this.renderBasic(), this.activeTab === 'media' && this.renderMedia(), this.activeTab === 'delivery' && v.showDelivery && this.renderDelivery(), this.activeTab === 'course' && v.showCourse && this.renderCourseTab(), this.activeTab === 'book' && v.showBook && this.renderBookTab(), this.activeTab === 'pool' && v.showPool && this.renderPool(), this.activeTab === 'billing' && this.renderBilling(), this.activeTab === 'versions' && v.showVersions && this.renderVersion()), this.renderFooter()];
  }
  renderTabs() {
    const v = this.tabVisibility();
    const tabs = [{
      k: 'basic',
      icon: 'fa-info-circle',
      label: this.t('tab_basic') || 'Básico',
      show: true
    }, {
      k: 'media',
      icon: 'fa-image',
      label: this.t('tab_media') || 'Mídia',
      show: true
    }, {
      k: 'delivery',
      icon: 'fa-cloud-download-alt',
      label: this.t('tab_delivery') || 'Entrega',
      show: v.showDelivery
    }, {
      k: 'course',
      icon: 'fa-graduation-cap',
      label: this.t('tab_course') || 'Curso',
      show: v.showCourse
    }, {
      k: 'book',
      icon: 'fa-book',
      label: this.t('tab_book') || 'Livro',
      show: v.showBook
    }, {
      k: 'pool',
      icon: 'fa-layer-group',
      label: this.t('tab_pool') || 'Pool',
      show: v.showPool
    }, {
      k: 'billing',
      icon: 'fa-credit-card',
      label: this.t('tab_billing') || 'Faturamento',
      show: true
    }, {
      k: 'versions',
      icon: 'fa-code-branch',
      label: this.t('tab_versions') || 'Versões',
      show: v.showVersions
    }].filter(t => t.show);

    // Se a aba ativa virou invisível (admin trocou tipo/flag), fallback pra basic
    if (!tabs.find(t => t.k === this.activeTab)) {
      this.activeTab = 'basic';
    }
    return m("div", {
      className: "MarketplaceProductModal-tabs",
      key: "tabs"
    }, tabs.map(tab => m("button", {
      key: tab.k,
      type: "button",
      className: this.activeTab === tab.k ? 'active' : '',
      onclick: () => this.activeTab = tab.k
    }, m("i", {
      className: "fas ".concat(tab.icon)
    }), tab.label)));
  }
  renderBasic() {
    var _this$form$extended_p, _this$form$sale_price, _this$form$sale_start, _this$form$sale_ends_, _this$form$discussion, _this$form$grants_gro;
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('section_basic_title')), m("p", {
      className: "helpText"
    }, this.t('section_basic_hint')), m("div", {
      className: "MarketplaceTypeChooser"
    }, this.renderTypeOption('physical', 'fa-box', this.t('type_physical_title'), this.t('type_physical_hint')), this.renderTypeOption('digital', 'fa-cloud-download-alt', this.t('type_digital_title'), this.t('type_digital_hint')), this.renderTypeOption('service', 'fa-concierge-bell', this.t('type_service_title'), this.t('type_service_hint')), this.renderTypeOption('course', 'fa-graduation-cap', this.t('type_course_title'), this.t('type_course_hint')), this.renderTypeOption('book', 'fa-book', this.t('type_book_title'), this.t('type_book_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('name')), m("input", {
      className: "FormControl",
      value: this.form.name,
      placeholder: this.t('name_placeholder'),
      oninput: e => this.form.name = e.target.value
    })), m("div", {
      className: "MarketplaceAdmin-row2"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('category')), m("select", {
      className: "FormControl",
      value: this.form.category_id,
      onchange: e => this.form.category_id = Number(e.target.value)
    }, this.attrs.categories.map(c => m("option", {
      key: c.id,
      value: c.id
    }, c.name)))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('price')), m("input", {
      className: "FormControl",
      type: "number",
      step: "0.01",
      min: "0",
      value: this.form.price,
      oninput: e => this.form.price = Number(e.target.value)
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('extended_price')), m("input", {
      className: "FormControl",
      type: "number",
      step: "0.01",
      min: "0",
      value: (_this$form$extended_p = this.form.extended_price) != null ? _this$form$extended_p : '',
      oninput: e => {
        const v = e.target.value;
        this.form.extended_price = v === '' ? null : Number(v);
      }
    }), m("small", {
      className: "helpText"
    }, this.t('extended_price_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('sale_price')), m("input", {
      className: "FormControl",
      type: "number",
      step: "0.01",
      min: "0",
      value: (_this$form$sale_price = this.form.sale_price) != null ? _this$form$sale_price : '',
      oninput: e => {
        const v = e.target.value;
        this.form.sale_price = v === '' ? null : Number(v);
      }
    }), m("small", {
      className: "helpText"
    }, this.t('sale_price_hint'))), m("div", {
      className: "Form-group MpForm-inline2"
    }, m("div", null, m("label", null, this.t('sale_starts_at')), m("input", {
      className: "FormControl",
      type: "datetime-local",
      value: (_this$form$sale_start = this.form.sale_starts_at) != null ? _this$form$sale_start : '',
      oninput: e => this.form.sale_starts_at = e.target.value || null
    })), m("div", null, m("label", null, this.t('sale_ends_at')), m("input", {
      className: "FormControl",
      type: "datetime-local",
      value: (_this$form$sale_ends_ = this.form.sale_ends_at) != null ? _this$form$sale_ends_ : '',
      oninput: e => this.form.sale_ends_at = e.target.value || null
    })))), this.form.type === 'physical' && m("div", {
      className: "MarketplaceAdmin-row2"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('shipping')), m("input", {
      className: "FormControl",
      type: "number",
      step: "0.01",
      min: "0",
      value: this.form.shipping_cost,
      oninput: e => this.form.shipping_cost = Number(e.target.value)
    }), m("small", {
      className: "helpText"
    }, this.t('shipping_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('stock')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      value: this.form.stock,
      oninput: e => this.form.stock = Number(e.target.value)
    }))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('description')), m("textarea", {
      className: "FormControl",
      rows: "4",
      placeholder: this.t('description_placeholder'),
      value: this.form.description || '',
      oninput: e => this.form.description = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('features')), m("textarea", {
      className: "FormControl",
      rows: "3",
      placeholder: this.t('features_placeholder'),
      value: this.form.features || '',
      oninput: e => this.form.features = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('features_hint'))), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.form.active,
      onchange: e => this.form.active = e.target.checked
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('active'), m("small", null, this.t('active_hint'))))), this.form.type === 'digital' && m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.form.is_open_source,
      onchange: e => this.form.is_open_source = e.target.checked
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('open_source'), m("small", null, this.t('open_source_hint'))))), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.form.featured,
      onchange: e => this.form.featured = e.target.checked
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('featured'), m("small", null, this.t('featured_hint'))))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('tags')), m("input", {
      className: "FormControl",
      type: "text",
      value: this.form.tags,
      placeholder: this.t('tags_placeholder'),
      oninput: e => this.form.tags = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('tags_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('visibility') || 'Visibilidade'), m("select", {
      className: "FormControl",
      value: this.form.visibility || 'public',
      onchange: e => this.form.visibility = e.target.value
    }, m("option", {
      value: "public"
    }, this.t('visibility_public') || 'Pública - aparece na loja'), m("option", {
      value: "private"
    }, this.t('visibility_private') || 'Privada - só por convite')), this.form.visibility === 'private' && m("small", {
      className: "helpText"
    }, this.t('visibility_private_hint') || 'Não aparece na loja. Gere convites na aba Convites depois de salvar.')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('discussion_link') || 'Discussão vinculada (ID)'), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      value: (_this$form$discussion = this.form.discussion_id) != null ? _this$form$discussion : '',
      placeholder: this.t('discussion_link_placeholder') || 'ex.: 42',
      oninput: e => {
        const v = e.target.value;
        this.form.discussion_id = v === '' ? null : Number(v);
      }
    }), m("small", {
      className: "helpText"
    }, this.t('discussion_link_hint') || 'Ao subir este produto, a discussão vinculada também sobe ao topo do fórum. Deixe vazio para não vincular.')), m("div", {
      className: "Form-group MpPlanAdmin"
    }, m("label", null, this.t('plan_section') || 'Plano (tier) - acesso'), m("small", {
      className: "helpText"
    }, this.t('plan_hint') || 'Conceda um grupo do Flarum e/ou dispare um webhook externo enquanto o comprador tiver o plano ativo (compra única paga ou assinatura ativa). Aparece em /plans.'), m("select", {
      className: "FormControl",
      value: String((_this$form$grants_gro = this.form.grants_group_id) != null ? _this$form$grants_gro : ''),
      onchange: e => {
        const v = e.target.value;
        this.form.grants_group_id = v ? Number(v) : null;
      }
    }, [m("option", {
      key: "__static",
      value: ""
    }, this.t('plan_no_group') || '- Não concede grupo -'), ...this.groups.map(g => m("option", {
      key: g.id,
      value: String(g.id)
    }, g.nameSingular))]), m("label", {
      className: "checkbox"
    }, m("input", {
      type: "checkbox",
      checked: this.form.plan_premium_bump,
      onchange: e => this.form.plan_premium_bump = e.target.checked
    }), this.t('plan_premium_bump') || 'Concede bump premium (assinantes sobem anúncios com mais frequência)'), m("input", {
      className: "FormControl",
      type: "url",
      placeholder: "https://exemplo.com/webhook (opcional)",
      value: this.form.plan_webhook_url || '',
      oninput: e => this.form.plan_webhook_url = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('plan_webhook_hint') || 'POST com o evento (activated ou cancelled) mais plan_id, user_id e username ao ativar/cancelar o plano.')));
  }
  renderTypeOption(type, icon, title, hint) {
    return m("label", {
      className: "MarketplaceTypeChooser-opt ".concat(this.form.type === type ? 'active' : '')
    }, m("input", {
      type: "radio",
      name: "type",
      value: type,
      checked: this.form.type === type,
      onchange: () => {
        this.form.type = type;
        if (type === 'digital' || type === 'service' || type === 'course' || type === 'book') {
          this.form.shipping_cost = 0;
          this.form.stock = 0;
        }
        if (type === 'service') {
          // Serviço sempre assina
          if (this.form.billing_cycle === 'one_time') {
            this.form.billing_cycle = 'monthly';
          }
          // Serviço não tem pacote Composer
          this.form.package_name = '';
        }
        if (type === 'course') {
          // Curso é entregue como curso (sem arquivo/composer/pool).
          this.form.package_name = '';
          this.form.unique_per_buyer = false;
          this.form.is_saas = false;
        }
        if (type === 'book') {
          // Livro é digital "puro": entrega o arquivo, sem composer.
          this.form.package_name = '';
          this.form.is_saas = false;
        }
      }
    }), m("span", {
      className: "MarketplaceTypeChooser-icon"
    }, m("i", {
      className: "fas ".concat(icon)
    })), m("span", {
      className: "MarketplaceTypeChooser-text"
    }, m("strong", null, title), m("small", null, hint)));
  }
  renderMedia() {
    const previewSrc = this.imagePreview || (this.form.image ? "/assets/marketplace/".concat(this.form.image) : null);
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('section_media_title')), m("p", {
      className: "helpText"
    }, this.t('section_media_hint')), previewSrc ? m("div", {
      className: "MarketplaceImagePreview"
    }, m("div", {
      className: "MarketplaceImagePreview-thumb"
    }, m("img", {
      src: previewSrc,
      alt: ""
    })), m("div", {
      style: {
        flex: 1
      }
    }, m("div", {
      style: {
        fontWeight: 600,
        marginBottom: 4
      }
    }, this.imageFile ? this.imageFile.name : this.form.image), m("small", {
      className: "helpText"
    }, this.imageFile ? this.formatSize(this.imageFile.size) : this.t('current_image')), m("div", {
      style: {
        marginTop: 10
      }
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--text",
      icon: "fas fa-trash",
      onclick: () => {
        this.imageFile = null;
        this.imagePreview = null;
        this.form.image = null;
      }
    }, this.t('remove_image'))))) : m("div", {
      className: "MarketplaceDropzone ".concat(this.dragOver === 'image' ? 'dragover' : ''),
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
      accept: "image/*",
      onchange: e => {
        var _files;
        const f = (_files = e.target.files) == null ? void 0 : _files[0];
        if (f) this.setImage(f);
      }
    }), m("i", {
      className: "fas fa-cloud-upload-alt MarketplaceDropzone-icon"
    }), m("div", {
      className: "MarketplaceDropzone-title"
    }, this.t('drop_or_click'), " ", m("strong", null, this.t('choose_image'))), m("div", {
      className: "MarketplaceDropzone-hint"
    }, this.t('image_hint'))), this.renderScreenshots());
  }
  renderScreenshots() {
    var _this$attrs$product;
    // Screenshots só podem ser gerenciadas após o produto existir (precisa do ID)
    const productId = (_this$attrs$product = this.attrs.product) == null ? void 0 : _this$attrs$product.id;
    if (!productId) {
      return m("div", {
        className: "MarketplaceScreenshots",
        style: {
          marginTop: 24
        }
      }, m("h4", null, this.t('screenshots_title') || 'Screenshots'), m("p", {
        className: "helpText"
      }, this.t('screenshots_after_save') || 'Salve o produto primeiro para poder anexar screenshots.'));
    }
    const list = Array.isArray(this.form.screenshots) ? this.form.screenshots : [];
    return m("div", {
      className: "MarketplaceScreenshots",
      style: {
        marginTop: 28
      }
    }, m("h4", null, this.t('screenshots_title') || 'Screenshots'), m("p", {
      className: "helpText"
    }, this.t('screenshots_hint') || 'Adicione até 12 imagens extras (galeria da página do produto).'), m("div", {
      className: "MarketplaceScreenshots-grid"
    }, list.map(s => m("div", {
      className: "MarketplaceScreenshots-item",
      key: s
    }, m("img", {
      src: "/assets/marketplace/".concat(s),
      alt: ""
    }), m("button", {
      type: "button",
      className: "MarketplaceScreenshots-remove",
      title: this.t('remove_screenshot'),
      onclick: () => this.removeScreenshot(s)
    }, m("i", {
      className: "fas fa-times"
    })))), list.length < 20 && m("label", {
      className: "MarketplaceScreenshots-add"
    }, m("input", {
      type: "file",
      accept: "image/*",
      multiple: true,
      style: {
        display: 'none'
      },
      onchange: e => {
        const files = e.target.files;
        if (files && files.length) this.addScreenshots(files);
      }
    }), m("i", {
      className: "fas fa-plus"
    }), m("span", null, this.t('add_screenshot') || 'Adicionar'))));
  }
  async addScreenshots(files) {
    var _this$attrs$product2;
    const productId = (_this$attrs$product2 = this.attrs.product) == null ? void 0 : _this$attrs$product2.id;
    if (!productId) return;
    const existing = Array.isArray(this.form.screenshots) ? this.form.screenshots : [];
    const maxSlots = 20 - existing.length;
    const toUpload = Array.from(files).slice(0, maxSlots);
    for (const file of toUpload) {
      const fd = new FormData();
      fd.append('file', file);
      try {
        const r = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().request({
          method: 'POST',
          url: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(productId, "/screenshots"),
          serialize: x => x,
          body: fd
        });
        this.form.screenshots = r.data.screenshots;
      } catch (_unused3) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'error'
        }, this.t('screenshot_upload_error') || 'Falha no upload');
      }
    }
    m.redraw();
  }
  async removeScreenshot(filename) {
    var _this$attrs$product3;
    const productId = (_this$attrs$product3 = this.attrs.product) == null ? void 0 : _this$attrs$product3.id;
    if (!productId) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('remove_screenshot_title') || 'Remover imagem',
      message: this.t('remove_screenshot_confirm') || 'Remover esta imagem do produto?',
      confirmLabel: this.t('remove_screenshot_action') || 'Remover',
      danger: true
    });
    if (!ok) return;
    try {
      const r = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().request({
        method: 'DELETE',
        url: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(productId, "/screenshots"),
        body: {
          filename
        }
      });
      this.form.screenshots = r.data.screenshots;
      m.redraw();
    } catch (_unused4) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('screenshot_remove_error') || 'Falha ao remover');
    }
  }

  /**
   * Divide `vendor/nome` em partes para preencher os dois campos.
   * Sempre vendor-lowercase, nome-kebab. Vazios permitidos.
   */
  splitPackage() {
    const raw = String(this.form.package_name || '');
    if (!raw.includes('/')) return {
      vendor: raw,
      name: ''
    };
    const _raw$split = raw.split('/'),
      _raw$split2 = (0,_babel_runtime_helpers_esm_toArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_raw$split),
      vendor = _raw$split2[0],
      rest = _arrayLikeToArray(_raw$split2).slice(1);
    return {
      vendor,
      name: rest.join('/')
    };
  }
  setPackageVendor(v) {
    const vendor = this.sanitizePackageSegment(v);
    const _this$splitPackage = this.splitPackage(),
      name = _this$splitPackage.name;
    this.form.package_name = vendor && name ? "".concat(vendor, "/").concat(name) : vendor || name ? "".concat(vendor).concat(name ? '/' + name : '') : '';
  }
  setPackageName(n) {
    const name = this.sanitizePackageSegment(n);
    const _this$splitPackage2 = this.splitPackage(),
      vendor = _this$splitPackage2.vendor;
    this.form.package_name = vendor && name ? "".concat(vendor, "/").concat(name) : vendor || name ? "".concat(vendor).concat(name ? '/' + name : '') : '';
  }
  sanitizePackageSegment(s) {
    // Composer package names: lowercase letters, digits, -, _, .
    return String(s || '').toLowerCase().replace(/[^a-z0-9\-_.]/g, '');
  }
  async loadActivationFields() {
    var _this$attrs$product4;
    const productId = (_this$attrs$product4 = this.attrs.product) == null ? void 0 : _this$attrs$product4.id;
    if (!productId) return;
    this.activationFieldsLoaded = true;
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/activation-fields?product_id=".concat(productId));
      this.activationFields = (_r$data2 = r.data) != null ? _r$data2 : [];
    } catch (_unused5) {
      this.activationFields = [];
    }
    m.redraw();
  }
  async saveActivationFieldsNow(productId) {
    var _this$attrs$product5;
    const pid = productId != null ? productId : (_this$attrs$product5 = this.attrs.product) == null ? void 0 : _this$attrs$product5.id;
    if (!pid) return;
    this.actFieldsSaving = true;
    try {
      var _r$data3;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/activation-fields?product_id=".concat(pid), {
        fields: this.activationFields.map((f, i) => {
          var _f$id;
          return {
            id: (_f$id = f.id) != null ? _f$id : undefined,
            label: f.label,
            type: f.type || 'text',
            required: !!f.required,
            prompt_at_checkout: !!f.prompt_at_checkout,
            sort_order: i
          };
        })
      });
      // Preserva instruction_image_url temporário do client se backend ainda não tem
      // (caso de upload pendente). Por padrão, usa o que o servidor retornou.
      this.activationFields = (_r$data3 = r.data) != null ? _r$data3 : [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('activation_fields_saved'));
    } catch (_unused6) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('activation_fields_error'));
    } finally {
      this.actFieldsSaving = false;
      m.redraw();
    }
  }
  async uploadActivationFieldImage(fieldIdx, file) {
    let field = this.activationFields[fieldIdx];
    if (!field) return;

    // Se ainda não foi salvo, salva primeiro pra ter ID.
    if (!field.id) {
      var _field;
      await this.saveActivationFieldsNow();
      field = this.activationFields[fieldIdx];
      if (!((_field = field) != null && _field.id)) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'error'
        }, this.t('activation_fields_error'));
        return;
      }
    }
    this.actImageUploadingFieldIdx = fieldIdx;
    m.redraw();
    const fd = new FormData();
    fd.append('file', file);
    try {
      const resp = await fetch(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/activation-field-image?field_id=".concat(field.id), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().session).csrfToken
        },
        body: fd
      });
      if (!resp.ok) throw new Error('upload_failed');
      const result = await resp.json();
      field.instruction_image_path = result.data.instruction_image_path;
      field.instruction_image_url = result.data.instruction_image_url;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('activation_image_uploaded'));
    } catch (_unused7) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('activation_image_error'));
    } finally {
      this.actImageUploadingFieldIdx = null;
      m.redraw();
    }
  }
  renderActivationFieldsEditor() {
    var _this$attrs$product6;
    const productId = (_this$attrs$product6 = this.attrs.product) == null ? void 0 : _this$attrs$product6.id;
    if (!productId) {
      return m("div", {
        className: "helpText",
        style: {
          marginTop: 8,
          paddingLeft: 4
        }
      }, m("i", {
        className: "fas fa-info-circle"
      }), " ", this.t('activation_save_first'));
    }
    if (!this.activationFieldsLoaded) {
      this.loadActivationFields();
      return m("div", {
        className: "helpText",
        style: {
          marginTop: 8
        }
      }, m("i", {
        className: "fas fa-circle-notch fa-spin"
      }));
    }
    const fields = this.activationFields;
    return m("div", {
      className: "MpActFieldsEditor"
    }, m("div", {
      className: "MpActFieldsEditor-header"
    }, m("strong", null, this.t('activation_fields_title')), m("p", {
      className: "helpText"
    }, this.t('activation_fields_hint'))), fields.length === 0 && m("div", {
      className: "MpActFieldsEditor-empty"
    }, m("i", {
      className: "fas fa-inbox"
    }), m("span", null, this.t('activation_fields_empty') || 'Nenhum campo definido ainda.')), fields.map((f, i) => m("div", {
      className: "MpActField",
      key: i
    }, m("div", {
      className: "MpActField-row"
    }, m("div", {
      className: "MpActField-grow"
    }, m("label", {
      className: "MpActField-mini-label"
    }, this.t('activation_field_label')), m("input", {
      className: "FormControl",
      placeholder: this.t('activation_field_label_placeholder') || this.t('activation_field_label'),
      value: f.label || '',
      oninput: e => {
        f.label = e.target.value;
      }
    })), m("div", {
      className: "MpActField-type"
    }, m("label", {
      className: "MpActField-mini-label"
    }, this.t('activation_field_type') || 'Tipo'), m("select", {
      className: "FormControl",
      value: f.type || 'text',
      onchange: e => {
        f.type = e.target.value;
      }
    }, m("option", {
      value: "text"
    }, this.t('activation_field_text')), m("option", {
      value: "textarea"
    }, this.t('activation_field_textarea')))), m("button", {
      type: "button",
      className: "MpActField-remove",
      title: this.t('activation_field_remove') || 'Remover',
      onclick: () => {
        fields.splice(i, 1);
        m.redraw();
      }
    }, m("i", {
      className: "fas fa-trash"
    }))), m("div", {
      className: "MpActField-toggles"
    }, m("label", {
      className: "MpActChip"
    }, m("input", {
      type: "checkbox",
      checked: !!f.required,
      onchange: e => {
        f.required = e.target.checked;
        m.redraw();
      }
    }), m("span", {
      className: "MpActChip-icon MpActChip-icon--required"
    }, m("i", {
      className: "fas fa-asterisk"
    })), m("span", {
      className: "MpActChip-text"
    }, m("strong", null, this.t('activation_field_required')), m("small", null, this.t('activation_field_required_hint') || 'Admin precisa preencher antes de ativar'))), m("label", {
      className: "MpActChip"
    }, m("input", {
      type: "checkbox",
      checked: !!f.prompt_at_checkout,
      onchange: e => {
        f.prompt_at_checkout = e.target.checked;
        m.redraw();
      }
    }), m("span", {
      className: "MpActChip-icon MpActChip-icon--checkout"
    }, m("i", {
      className: "fas fa-shopping-cart"
    })), m("span", {
      className: "MpActChip-text"
    }, m("strong", null, this.t('activation_field_prompt_checkout') || 'Pedir no checkout'), m("small", null, this.t('activation_field_prompt_checkout_hint') || 'Cliente preenche durante a compra (você usa pra ativar)')))), m("div", {
      className: "MpActField-manual"
    }, m("div", {
      className: "MpActField-manual-label"
    }, m("i", {
      className: "fas fa-book-open"
    }), m("span", null, m("strong", null, this.t('activation_field_manual_title') || 'Manual visual (opcional)'), m("small", null, this.t('activation_field_manual_hint') || 'Anexe PNG/JPG/GIF para instruir o cliente sobre este campo'))), f.instruction_image_url ? m("div", {
      className: "MpActField-manual-preview"
    }, m("a", {
      href: f.instruction_image_url,
      target: "_blank",
      rel: "noopener"
    }, m("img", {
      src: f.instruction_image_url,
      alt: f.label
    })), m("label", {
      className: "MpActField-manual-replace"
    }, this.actImageUploadingFieldIdx === i ? m('[', null, m("i", {
      className: "fas fa-circle-notch fa-spin"
    }), " ", this.t('activation_uploading')) : m('[', null, m("i", {
      className: "fas fa-sync-alt"
    }), " ", this.t('activation_replace_image') || 'Trocar manual'), m("input", {
      type: "file",
      accept: "image/png,image/gif,image/jpeg,image/webp",
      disabled: this.actImageUploadingFieldIdx !== null,
      onchange: e => {
        var _files2;
        const file = (_files2 = e.target.files) == null ? void 0 : _files2[0];
        if (file) this.uploadActivationFieldImage(i, file);
      }
    }))) : m("label", {
      className: "MpActField-manual-dropzone ".concat(this.actImageUploadingFieldIdx === i ? 'is-uploading' : '')
    }, this.actImageUploadingFieldIdx === i ? m('[', null, m("i", {
      className: "fas fa-circle-notch fa-spin"
    }), " ", m("span", null, this.t('activation_uploading'))) : m('[', null, m("i", {
      className: "fas fa-cloud-upload-alt"
    }), m("span", null, this.t('activation_field_manual_upload') || 'Anexar manual'), m("small", null, "PNG \xB7 JPG \xB7 GIF \xB7 WEBP")), m("input", {
      type: "file",
      accept: "image/png,image/gif,image/jpeg,image/webp",
      disabled: this.actImageUploadingFieldIdx !== null,
      onchange: e => {
        var _files3;
        const file = (_files3 = e.target.files) == null ? void 0 : _files3[0];
        if (file) this.uploadActivationFieldImage(i, file);
      }
    }))))), m("div", {
      className: "MpActFieldsEditor-actions"
    }, m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => {
        fields.push({
          label: '',
          type: 'text',
          required: false,
          prompt_at_checkout: false
        });
        m.redraw();
      }
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('activation_add_field')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.actFieldsSaving,
      onclick: () => this.saveActivationFieldsNow()
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('activation_save_fields'))));
  }
  renderDelivery() {
    const isService = this.form.type === 'service';
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, isService ? this.t('section_service_title') : this.t('section_digital_title')), m("p", {
      className: "helpText"
    }, isService ? this.t('section_service_hint') : this.t('section_digital_hint')), !isService && this.digitalFile ? m("div", {
      className: "MarketplaceDropzone-file"
    }, m("div", {
      className: "MarketplaceDropzone-file-icon"
    }, m("i", {
      className: "fas fa-file-archive"
    })), m("div", {
      className: "MarketplaceDropzone-file-info"
    }, m("div", {
      className: "name"
    }, this.digitalFile.name), m("div", {
      className: "size"
    }, this.formatSize(this.digitalFile.size), " \xB7 ", this.t('ready_to_upload'))), m("button", {
      type: "button",
      className: "remove",
      onclick: () => this.digitalFile = null
    }, m("i", {
      className: "fas fa-times"
    }))) : !isService && this.form.file_path ? m("div", {
      className: "MarketplaceDropzone-file"
    }, m("div", {
      className: "MarketplaceDropzone-file-icon"
    }, m("i", {
      className: "fas fa-file-alt"
    })), m("div", {
      className: "MarketplaceDropzone-file-info"
    }, m("div", {
      className: "name"
    }, this.form.original_filename || this.form.file_path), m("div", {
      className: "size"
    }, this.t('current_file'))), m("button", {
      type: "button",
      className: "remove",
      title: this.t('remove_file'),
      disabled: this.deletingFile,
      onclick: () => this.removeCurrentFile()
    }, m("i", {
      className: this.deletingFile ? 'fas fa-spinner fa-spin' : 'fas fa-trash'
    }))) : null, isService && m('[', null, m("div", {
      className: "Form-group",
      style: {
        marginTop: 14
      }
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: !!this.form.manual_activation,
      onchange: e => {
        var _this$attrs$product7;
        this.form.manual_activation = e.target.checked;
        if (this.form.manual_activation && (_this$attrs$product7 = this.attrs.product) != null && _this$attrs$product7.id && !this.activationFieldsLoaded) {
          this.loadActivationFields();
        }
      }
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('manual_activation'), m("small", null, this.t('manual_activation_hint'))))), !!this.form.manual_activation && this.renderActivationFieldsEditor()), !isService && m('[', null, m("div", {
      className: "MarketplaceDropzone ".concat(this.dragOver === 'digital' ? 'dragover' : ''),
      style: {
        marginTop: 14
      },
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
        var _files$, _files4;
        return this.digitalFile = (_files$ = (_files4 = e.target.files) == null ? void 0 : _files4[0]) != null ? _files$ : null;
      }
    }), m("i", {
      className: "fas fa-file-upload MarketplaceDropzone-icon"
    }), m("div", {
      className: "MarketplaceDropzone-title"
    }, this.t('drop_or_click'), " ", m("strong", null, this.t('choose_file'))), m("div", {
      className: "MarketplaceDropzone-hint"
    }, this.t('digital_hint'))), m("div", {
      className: "Form-group",
      style: {
        marginTop: 18
      }
    }, m("label", null, this.t('download_limit')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      style: {
        maxWidth: 180
      },
      value: this.downloadLimit,
      oninput: e => this.downloadLimit = Number(e.target.value)
    }), m("small", {
      className: "helpText"
    }, this.t('download_limit_hint'))), m("div", {
      className: "Form-group",
      style: {
        marginTop: 18
      }
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: !!this.form.package_name || this.composerEnabled,
      onchange: e => {
        const checked = e.target.checked;
        this.composerEnabled = checked;
        if (!checked) {
          this.form.package_name = '';
          this.form.is_saas = false;
        }
      }
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('is_composer_package') || 'Distribuir como pacote Composer', m("small", null, this.t('is_composer_package_hint') || 'Habilite para clientes instalarem via `composer require`.')))), (!!this.form.package_name || this.composerEnabled) && m("div", {
      className: "MarketplaceAdmin-subPanel",
      style: {
        marginTop: 6
      }
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('package_composer') || 'Pacote Composer'), m("div", {
      className: "MarketplaceComposerField"
    }, m("input", {
      className: "FormControl",
      placeholder: this.t('package_vendor_placeholder') || 'vendor',
      value: this.splitPackage().vendor,
      oninput: e => this.setPackageVendor(e.target.value)
    }), m("span", {
      className: "MarketplaceComposerField-sep"
    }, "/"), m("input", {
      className: "FormControl",
      placeholder: this.t('package_name_placeholder') || 'nome-do-pacote',
      value: this.splitPackage().name,
      oninput: e => this.setPackageName(e.target.value)
    })), m("small", {
      className: "helpText"
    }, this.t('package_name_hint'), this.form.package_name && m('[', null, ' ', m("strong", null, "(", this.form.package_name, ")")))), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.form.is_saas,
      onchange: e => this.form.is_saas = e.target.checked
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('is_saas'), m("small", null, this.t('is_saas_hint'))))), this.renderGithubPanel())));
  }
  renderGithubPanel() {
    var _this$attrs$product8;
    if (!this.githubReposLoaded && !this.githubReposLoading) this.loadGithubRepos();
    const hasRepos = this.githubRepos.length > 0;
    return m("div", {
      className: "Form-group MarketplaceGithubPanel",
      style: {
        marginTop: 12
      }
    }, m("label", null, this.t('github_repo_label')), hasRepos ? m("select", {
      className: "FormControl",
      value: this.form.github_repo || '',
      onchange: e => this.form.github_repo = e.target.value
    }, [m("option", {
      key: "__static",
      value: ""
    }, this.t('github_repo_choose') || '- selecione -'),
    // Repo já vinculado ausente da lista carregada (paginação, token
    // expirado, rename): injeta como opção para o select exibir a
    // seleção salva em vez de cair no placeholder.
    ...(this.form.github_repo && !this.githubRepos.includes(this.form.github_repo) ? [m("option", {
      key: "__saved",
      value: this.form.github_repo
    }, this.form.github_repo)] : []), ...this.githubRepos.map(r => m("option", {
      key: r,
      value: r
    }, r))]) : m("input", {
      className: "FormControl",
      placeholder: this.t('github_repo_placeholder') || 'owner/repo',
      value: this.form.github_repo || '',
      oninput: e => this.form.github_repo = e.target.value
    }), m("small", {
      className: "helpText"
    }, hasRepos ? this.t('github_repo_pick_hint') : this.t('github_repo_hint')), (_this$attrs$product8 = this.attrs.product) != null && _this$attrs$product8.id ? m("div", {
      style: {
        marginTop: 10
      }
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      icon: "fab fa-github",
      loading: this.importingGithub,
      disabled: !(this.form.github_repo || '').trim(),
      onclick: () => this.importGithubReleases()
    }, this.t('github_import')), m("small", {
      className: "helpText"
    }, this.t('github_import_hint'))) : m("small", {
      className: "helpText"
    }, this.t('github_save_first')));
  }
  async loadGithubRepos() {
    this.githubReposLoading = true;
    try {
      var _r$data4;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/github/repos');
      this.githubRepos = ((_r$data4 = r.data) != null ? _r$data4 : []).map(x => x.full_name).filter(Boolean);
    } catch (_unused8) {
      this.githubRepos = [];
    } finally {
      this.githubReposLoading = false;
      this.githubReposLoaded = true;
      m.redraw();
    }
  }
  async importGithubReleases() {
    var _this$attrs$product9;
    if (!((_this$attrs$product9 = this.attrs.product) != null && _this$attrs$product9.id)) return;
    const repo = (this.form.github_repo || '').trim();
    if (!repo) return;
    this.importingGithub = true;
    m.redraw();
    try {
      /* Persiste o repositório antes de sincronizar, para o backend ler
         o valor atual mesmo se o admin não tiver salvo o produto ainda. */
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(this.attrs.product.id), {
        github_repo: repo,
        github_permission: this.form.github_permission || 'pull'
      });
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/products/".concat(this.attrs.product.id, "/github/import"), {
        force: false
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('github_import_queued'));
    } catch (e) {
      var _e$response;
      const code = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error;
      const key = code === 'not_composer' ? 'github_err_not_composer' : code === 'no_repo' ? 'github_err_no_repo' : 'github_import_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t(key));
    } finally {
      this.importingGithub = false;
      m.redraw();
    }
  }
  renderCourseTab() {
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('section_course_title') || 'Curso'), m("p", {
      className: "helpText"
    }, this.t('section_course_hint') || 'Vincule o conteúdo do curso. Ao comprar, o cliente recebe acesso ao curso (não a um download).'), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('course_link_label')), m("select", {
      className: "FormControl",
      value: this.form.course_id ? String(this.form.course_id) : '',
      onchange: e => {
        const v = e.target.value;
        this.form.course_id = v ? Number(v) : null;
      }
    }, [m("option", {
      key: "__static",
      value: ""
    }, this.t('course_link_none')), ...this.courses.map(c => m("option", {
      key: c.id,
      value: String(c.id)
    }, c.title))]), m("p", {
      className: "helpText"
    }, this.t('course_link_hint'))));
  }
  renderBookTab() {
    const formats = ['ebook', 'pdf', 'epub', 'audiobook'];
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('type_book_title') || 'Livro'), m("p", {
      className: "helpText"
    }, this.t('type_book_hint') || 'Livro digital entregue como download. Aparece na loja de livros.'), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('field_book_authors')), m("input", {
      className: "FormControl",
      value: this.form.book_authors,
      oninput: e => this.form.book_authors = e.target.value
    })), m("div", {
      className: "MarketplaceAdmin-row2"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('field_book_format')), m("select", {
      className: "FormControl",
      value: this.form.book_format,
      onchange: e => this.form.book_format = e.target.value
    }, formats.map(f => m("option", {
      key: f,
      value: f
    }, f)))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('field_book_language')), m("input", {
      className: "FormControl",
      value: this.form.book_language,
      oninput: e => this.form.book_language = e.target.value
    }))));
  }
  renderPool() {
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('tab_pool') || 'Pool de arquivos únicos'), m("p", {
      className: "helpText"
    }, this.t('unique_per_buyer_hint') || 'Cada compra consome 1 arquivo do pool. Ideal para ingressos digitais, códigos serial, chaves únicas.'), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.form.unique_per_buyer,
      onchange: e => {
        var _this$attrs$product0;
        this.form.unique_per_buyer = e.target.checked;
        if (this.form.unique_per_buyer && (_this$attrs$product0 = this.attrs.product) != null && _this$attrs$product0.id && !this.assetsPool) this.loadAssets();
      }
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('unique_per_buyer') || '1 arquivo por comprador', m("small", null, this.t('unique_per_buyer_hint') || 'Cada compra entrega um arquivo distinto do pool.')))), this.form.unique_per_buyer && this.renderAssetsPool());
  }
  renderBilling() {
    const hasYearlyValue = this.form.price_yearly !== null && this.form.price_yearly !== undefined;
    const isRecurring = this.form.billing_cycle && this.form.billing_cycle !== 'one_time';
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('tab_billing') || 'Faturamento'), m("p", {
      className: "helpText"
    }, this.t('section_billing_hint') || 'Como o cliente paga: compra única, mensal ou anual. Stripe Prices são criados automaticamente ao salvar.'), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('billing_cycle')), m("select", {
      className: "FormControl",
      value: this.form.billing_cycle || 'one_time',
      onchange: e => this.form.billing_cycle = e.target.value
    }, m("option", {
      value: "one_time"
    }, this.t('billing_one_time')), m("option", {
      value: "monthly"
    }, this.t('billing_monthly')), m("option", {
      value: "yearly"
    }, this.t('billing_yearly'))), m("small", {
      className: "helpText"
    }, this.t('billing_cycle_hint'))), isRecurring && m("div", {
      className: "MarketplaceAdmin-stripeSync"
    }, this.form.stripe_price_id ? m("div", {
      className: "MarketplaceAdmin-stripeSync-current"
    }, m("i", {
      className: "fab fa-stripe-s"
    }), m("div", null, m("strong", null, this.t('stripe_price_linked')), m("code", null, this.form.stripe_price_id)), m("small", {
      className: "helpText"
    }, this.t('stripe_price_auto_hint'))) : m("div", {
      className: "MarketplaceAdmin-stripeSync-pending"
    }, m("i", {
      className: "fas fa-magic"
    }), m("div", null, m("strong", null, this.t('stripe_price_will_create')), m("small", {
      className: "helpText"
    }, this.t('stripe_price_will_create_hint')))), m("details", {
      className: "MarketplaceAdmin-stripeSync-advanced"
    }, m("summary", null, this.t('stripe_price_advanced')), m("div", {
      className: "Form-group",
      style: {
        marginTop: 8
      }
    }, m("label", null, this.t('stripe_price_id')), m("input", {
      className: "FormControl",
      placeholder: "price_XXXXXXXXXXXXXX",
      value: this.form.stripe_price_id || '',
      oninput: e => this.form.stripe_price_id = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('stripe_price_id_hint'))))), isRecurring && m("div", {
      className: "Form-group",
      style: {
        marginTop: 14
      }
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: hasYearlyValue,
      onchange: e => {
        const checked = e.target.checked;
        if (checked) {
          this.form.price_yearly = this.form.price_yearly || Number(this.form.price || 0) * 10;
        } else {
          this.form.price_yearly = null;
          this.form.stripe_price_id_yearly = '';
        }
      }
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('dual_billing') || 'Permitir cliente escolher mensal × anual', m("small", null, this.t('dual_billing_hint') || 'Define dois preços. No checkout, o cliente escolhe entre mensal e anual.')))), isRecurring && hasYearlyValue && m("div", {
      className: "MarketplaceAdmin-row2"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('price_monthly') || 'Preço mensal'), m("input", {
      className: "FormControl",
      type: "number",
      step: "0.01",
      min: "0",
      value: this.form.price,
      oninput: e => this.form.price = Number(e.target.value)
    }), m("small", {
      className: "helpText"
    }, this.t('price_monthly_hint') || 'Valor cobrado todo mês.')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('price_yearly') || 'Preço anual'), m("input", {
      className: "FormControl",
      type: "number",
      step: "0.01",
      min: "0",
      value: this.form.price_yearly,
      oninput: e => this.form.price_yearly = Number(e.target.value)
    }), m("small", {
      className: "helpText"
    }, this.t('price_yearly_hint') || 'Valor cobrado uma vez por ano.'))), isRecurring && hasYearlyValue && m("div", {
      className: "MarketplaceAdmin-stripeSync"
    }, this.form.stripe_price_id_yearly ? m("div", {
      className: "MarketplaceAdmin-stripeSync-current"
    }, m("i", {
      className: "fab fa-stripe-s"
    }), m("div", null, m("strong", null, this.t('stripe_price_yearly_linked') || 'Price anual criado no Stripe'), m("code", null, this.form.stripe_price_id_yearly)), m("small", {
      className: "helpText"
    }, this.t('stripe_price_yearly_auto_hint') || 'Atualiza automático se o preço anual mudar. Assinantes atuais mantêm o valor antigo.')) : m("div", {
      className: "MarketplaceAdmin-stripeSync-pending"
    }, m("i", {
      className: "fas fa-magic"
    }), m("div", null, m("strong", null, this.t('stripe_price_yearly_will_create') || 'Price anual será criado ao salvar'), m("small", {
      className: "helpText"
    }, this.t('stripe_price_yearly_will_create_hint') || 'Stripe Price recorrente com interval=year e o valor que você definiu acima - sem precisar abrir o dashboard.'))), m("details", {
      className: "MarketplaceAdmin-stripeSync-advanced"
    }, m("summary", null, this.t('stripe_price_advanced')), m("div", {
      className: "Form-group",
      style: {
        marginTop: 8
      }
    }, m("label", null, this.t('stripe_price_id_yearly') || 'Stripe Price ID - anual'), m("input", {
      className: "FormControl",
      placeholder: "price_XXXXXXXXXXXXXX",
      value: this.form.stripe_price_id_yearly || '',
      oninput: e => this.form.stripe_price_id_yearly = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('stripe_price_id_yearly_hint_manual') || 'Opcional - cole aqui um Price ID anual já existente no Stripe se quiser reaproveitar.')))));
  }
  renderVersion() {
    var _this$attrs$product1, _this$attrs$product10;
    const updatedAt = this.form.version_updated_at ? new Date(this.form.version_updated_at).toLocaleString() : null;
    if (!this.versionsLoaded && (_this$attrs$product1 = this.attrs.product) != null && _this$attrs$product1.id) this.loadVersions();
    return m("div", {
      className: "MarketplaceProductModal-panel"
    }, m("h4", null, this.t('section_version_title')), m("p", {
      className: "helpText"
    }, this.t('section_version_hint')), m("div", {
      className: "MarketplaceAdmin-versionCurrent"
    }, m("div", {
      className: "label"
    }, this.t('current_version')), m("div", {
      className: "fields"
    }, m("input", {
      className: "FormControl",
      placeholder: "1.0.0",
      value: this.form.version || '',
      oninput: e => this.form.version = e.target.value
    }), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      value: this.downloadLimit,
      placeholder: this.t('download_limit'),
      oninput: e => this.downloadLimit = Number(e.target.value),
      title: this.t('download_limit_hint'),
      style: {
        maxWidth: 140
      }
    })), updatedAt && m("small", {
      className: "helpText"
    }, this.t('version_updated_at'), ": ", updatedAt)), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('changelog')), m("textarea", {
      className: "FormControl",
      rows: "6",
      placeholder: this.t('changelog_placeholder'),
      value: this.form.changelog || '',
      oninput: e => this.form.changelog = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('changelog_hint'))), ((_this$attrs$product10 = this.attrs.product) == null ? void 0 : _this$attrs$product10.id) && m("div", {
      className: "MarketplaceAdmin-versionHistory"
    }, m("h4", null, this.t('version_history')), m("p", {
      className: "helpText"
    }, this.t('version_history_hint')), this.versions.length === 0 ? m("div", {
      className: "empty"
    }, m("i", {
      className: "fas fa-code-branch"
    }), m("p", null, this.t('no_versions_yet'))) : m("table", {
      className: "MarketplaceAdmin-table MarketplaceAdmin-versionsTable"
    }, m("thead", null, m("tr", null, m("th", null, this.t('version')), m("th", null, this.t('released')), m("th", null, this.t('changelog')), m("th", null, this.t('file')), m("th", null))), m("tbody", null, this.versions.map(v => m("tr", {
      key: v.id,
      className: v.is_current ? 'is-current' : ''
    }, m("td", null, m("code", null, v.version), v.is_current && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--paid",
      style: {
        marginLeft: 6
      }
    }, this.t('current'))), m("td", null, m("small", null, v.released_at ? new Date(v.released_at).toLocaleDateString() : '-')), m("td", null, this.editingVersion === v.version ? m("textarea", {
      className: "FormControl",
      rows: "2",
      value: this.editingChangelog,
      oninput: e => this.editingChangelog = e.target.value
    }) : m("small", {
      title: v.changelog || ''
    }, v.changelog ? v.changelog.length > 60 ? v.changelog.substring(0, 60) + '…' : v.changelog : m("em", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "\u2014"))), m("td", null, v.file_path ? m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, m("i", {
      className: "fas fa-file-archive"
    }), " ", this.formatSize(v.file_size || 0)) : m("small", {
      style: {
        color: 'var(--mp-warning)'
      }
    }, this.t('no_file_for_version'))), m("td", null, this.editingVersion === v.version ? m('[', null, m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.saveVersionEdit(v)
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('save')), m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => {
        this.editingVersion = null;
      }
    }, m("i", {
      className: "fas fa-times"
    }))) : m('[', null, !v.is_current && v.file_path && m("button", {
      type: "button",
      className: "Button Button--text",
      title: this.t('make_current'),
      onclick: () => this.makeCurrent(v)
    }, m("i", {
      className: "fas fa-star"
    })), m("button", {
      type: "button",
      className: "Button Button--text",
      title: this.t('edit_changelog'),
      onclick: () => this.startEditVersion(v)
    }, m("i", {
      className: "fas fa-pen"
    })), m("button", {
      type: "button",
      className: "Button Button--text",
      style: {
        color: 'var(--mp-danger)'
      },
      title: this.t('delete_version'),
      onclick: () => this.deleteVersion(v)
    }, m("i", {
      className: "fas fa-trash"
    }))))))))));
  }
  async loadVersions() {
    var _this$attrs$product11;
    if (!((_this$attrs$product11 = this.attrs.product) != null && _this$attrs$product11.id)) return;
    this.versionsLoaded = true;
    try {
      var _r$data5;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/products/".concat(this.attrs.product.id, "/versions"));
      this.versions = (_r$data5 = r.data) != null ? _r$data5 : [];
    } catch (_unused9) {
      this.versions = [];
    }
    m.redraw();
  }
  startEditVersion(v) {
    this.editingVersion = v.version;
    this.editingChangelog = v.changelog || '';
  }
  async saveVersionEdit(v) {
    var _this$attrs$product12;
    const productId = (_this$attrs$product12 = this.attrs.product) == null ? void 0 : _this$attrs$product12.id;
    if (!productId) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(productId, "/versions/").concat(encodeURIComponent(v.version)), {
        changelog: this.editingChangelog
      });
      v.changelog = this.editingChangelog;
      this.editingVersion = null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('version_saved'));
    } catch (_unused0) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('version_save_error'));
    }
    m.redraw();
  }
  async makeCurrent(v) {
    var _this$attrs$product13;
    const productId = (_this$attrs$product13 = this.attrs.product) == null ? void 0 : _this$attrs$product13.id;
    if (!productId) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('confirm_make_current_title') || 'Definir versão atual',
      message: this.t('confirm_make_current', {
        version: v.version
      }),
      confirmLabel: this.t('set_current_action') || 'Definir'
    });
    if (!ok) return;
    try {
      var _this$attrs$onSaved, _this$attrs;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(productId, "/versions/").concat(encodeURIComponent(v.version)), {
        make_current: true
      });
      await this.loadVersions();
      // Reflete na UI do form
      this.form.version = v.version;
      this.form.changelog = v.changelog || '';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('version_set_current'));
      (_this$attrs$onSaved = (_this$attrs = this.attrs).onSaved) == null || _this$attrs$onSaved.call(_this$attrs);
    } catch (_unused1) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('version_save_error'));
    }
    m.redraw();
  }
  async deleteVersion(v) {
    var _this$attrs$product14;
    const productId = (_this$attrs$product14 = this.attrs.product) == null ? void 0 : _this$attrs$product14.id;
    if (!productId) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('confirm_delete_version_title') || 'Excluir versão',
      message: this.t('confirm_delete_version', {
        version: v.version
      }),
      confirmLabel: this.t('confirm_delete_action') || 'Excluir',
      danger: true
    });
    if (!ok) return;
    try {
      var _this$attrs$onSaved2, _this$attrs2;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(productId, "/versions/").concat(encodeURIComponent(v.version)));
      await this.loadVersions();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('version_deleted'));
      (_this$attrs$onSaved2 = (_this$attrs2 = this.attrs).onSaved) == null || _this$attrs$onSaved2.call(_this$attrs2);
    } catch (_unused10) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('version_delete_error'));
    }
    m.redraw();
  }
  renderFooter() {
    return m("div", {
      className: "MarketplaceProductModal-footer",
      key: "footer"
    }, m("div", {
      className: "meta"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.form.type === 'digital' || this.form.type === 'book' ? this.t('footer_digital') : this.t('footer_physical')), m("div", {
      className: "actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      onclick: () => this.hide()
    }, this.t('cancel') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.saving,
      onclick: () => this.save()
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('save'))));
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
  async removeCurrentFile() {
    var _this$attrs$product15;
    if (this.deletingFile) return;
    if (!((_this$attrs$product15 = this.attrs.product) != null && _this$attrs$product15.id)) return;
    const confirmRemove = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('remove_file_title') || 'Remover arquivo',
      message: this.t('remove_file_confirm'),
      confirmLabel: this.t('remove_file_action') || 'Remover',
      danger: true
    });
    if (!confirmRemove) return;
    const keepHistory = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('keep_version_history_title') || 'Manter histórico?',
      message: this.t('keep_version_history'),
      confirmLabel: this.t('keep_version_history_yes') || 'Manter histórico',
      cancelLabel: this.t('keep_version_history_no') || 'Apagar tudo'
    });
    const url = "/marketplace/admin/products/".concat(this.attrs.product.id, "/file") + (keepHistory ? '' : '?all=1');
    this.deletingFile = true;
    try {
      var _this$attrs$onSaved3, _this$attrs3;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', url);
      this.form.file_path = null;
      this.form.original_filename = null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('file_removed'));
      (_this$attrs$onSaved3 = (_this$attrs3 = this.attrs).onSaved) == null || _this$attrs$onSaved3.call(_this$attrs3);
    } catch (_unused11) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('file_remove_error'));
    } finally {
      this.deletingFile = false;
      m.redraw();
    }
  }
  formatSize(bytes) {
    if (bytes < 1024) return "".concat(bytes, " B");
    if (bytes < 1024 * 1024) return "".concat((bytes / 1024).toFixed(1), " KB");
    if (bytes < 1024 * 1024 * 1024) return "".concat((bytes / (1024 * 1024)).toFixed(1), " MB");
    return "".concat((bytes / (1024 * 1024 * 1024)).toFixed(1), " GB");
  }
  async save() {
    if (this.saving) return;
    this.saving = true;
    try {
      var _this$attrs$product16;
      let id = (_this$attrs$product16 = this.attrs.product) == null ? void 0 : _this$attrs$product16.id;
      // Livro é digital por baixo: manda type=digital + os metadados do livro.
      const isBook = this.form.type === 'book';
      const payload = _objectSpread(_objectSpread({}, this.form), {}, {
        type: isBook ? 'digital' : this.form.type,
        download_limit: this.downloadLimit
      });
      if (isBook) {
        payload.book = {
          authors: this.form.book_authors.trim(),
          format: this.form.book_format,
          language: this.form.book_language.trim()
        };
      }
      if (id) {
        await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(id), payload);
      } else {
        const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', '/marketplace/admin/products', payload);
        id = r.data.id;
      }
      if (this.imageFile) {
        const fd = new FormData();
        fd.append('file', this.imageFile);
        const imgRes = await fetch(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(id, "/image"), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().session).csrfToken
          },
          body: fd
        });
        if (!imgRes.ok) throw new Error('image_upload_failed');
      }
      if ((this.form.type === 'digital' || this.form.type === 'book') && this.digitalFile) {
        const fd = new FormData();
        fd.append('file', this.digitalFile);
        fd.append('download_limit', String(this.downloadLimit));
        if (this.form.version) fd.append('version', String(this.form.version));
        if (this.form.changelog) fd.append('changelog', String(this.form.changelog));
        const fileRes = await fetch(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(id, "/file"), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().session).csrfToken
          },
          body: fd
        });
        if (!fileRes.ok) throw new Error('file_upload_failed');
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.saved'));
      this.attrs.onSaved();
      this.hide();
    } catch (e) {
      var _e$response$error, _e$response2;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, (_e$response$error = e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) != null ? _e$response$error : 'error');
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  async loadAssets() {
    var _this$attrs$product17;
    const productId = (_this$attrs$product17 = this.attrs.product) == null ? void 0 : _this$attrs$product17.id;
    if (!productId) return;
    this.assetsLoading = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/products/".concat(productId, "/assets"));
      this.assetsPool = r.data;
    } catch (e) {
      this.assetsPool = {
        available: 0,
        claimed: 0,
        total: 0,
        assets: []
      };
    } finally {
      this.assetsLoading = false;
      m.redraw();
    }
  }
  async uploadAssets() {
    var _this$attrs$product18;
    const productId = (_this$attrs$product18 = this.attrs.product) == null ? void 0 : _this$attrs$product18.id;
    if (!productId || this.poolFiles.length === 0 || this.poolUploading) return;
    this.poolUploading = true;
    try {
      const fd = new FormData();
      for (const f of this.poolFiles) fd.append('files[]', f);
      const res = await fetch(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(productId, "/assets"), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().session).csrfToken
        },
        body: fd
      });
      if (!res.ok) throw new Error('upload_failed');
      this.poolFiles = [];
      await this.loadAssets();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('assets_uploaded') || 'Arquivos enviados');
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('assets_upload_error') || 'Falha no upload');
    } finally {
      this.poolUploading = false;
      m.redraw();
    }
  }
  async deleteAsset(assetId) {
    var _this$attrs$product19;
    const productId = (_this$attrs$product19 = this.attrs.product) == null ? void 0 : _this$attrs$product19.id;
    if (!productId) return;
    if (!confirm(this.t('asset_delete_confirm') || 'Remover este arquivo do pool?')) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(productId, "/assets/").concat(assetId));
      await this.loadAssets();
    } catch (e) {
      var _e$response$error2, _e$response3;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, (_e$response$error2 = e == null || (_e$response3 = e.response) == null ? void 0 : _e$response3.error) != null ? _e$response$error2 : 'error');
    }
  }
  renderAssetsPool() {
    var _this$attrs$product20, _pool$available, _pool$claimed, _pool$total;
    const productId = (_this$attrs$product20 = this.attrs.product) == null ? void 0 : _this$attrs$product20.id;
    if (!productId) {
      return m("div", {
        className: "MpAdmin-poolHint helpText",
        style: {
          marginTop: 12
        }
      }, m("i", {
        className: "fas fa-info-circle"
      }), " ", this.t('pool_save_first') || 'Salve o produto primeiro pra começar a subir arquivos do pool.');
    }
    if (this.assetsPool === null && !this.assetsLoading) {
      this.loadAssets();
    }
    const pool = this.assetsPool;
    return m("div", {
      className: "MpAdmin-pool",
      style: {
        marginTop: 16
      }
    }, m("div", {
      className: "MpAdmin-poolStats"
    }, m("span", null, m("strong", null, (_pool$available = pool == null ? void 0 : pool.available) != null ? _pool$available : '–'), " ", this.t('pool_available') || 'disponíveis'), m("span", null, m("strong", null, (_pool$claimed = pool == null ? void 0 : pool.claimed) != null ? _pool$claimed : '–'), " ", this.t('pool_claimed') || 'entregues'), m("span", null, m("strong", null, (_pool$total = pool == null ? void 0 : pool.total) != null ? _pool$total : '–'), " ", this.t('pool_total') || 'total')), m("div", {
      className: "MarketplaceDropzone",
      style: {
        marginTop: 12
      }
    }, m("input", {
      type: "file",
      multiple: true,
      onchange: e => {
        const fl = e.target.files;
        this.poolFiles = fl ? Array.from(fl) : [];
      }
    }), m("i", {
      className: "fas fa-layer-group MarketplaceDropzone-icon"
    }), m("div", {
      className: "MarketplaceDropzone-title"
    }, this.t('pool_drop_or_click') || 'Selecione 1 ou mais arquivos pro pool'), m("div", {
      className: "MarketplaceDropzone-hint"
    }, this.t('pool_dropzone_hint') || 'Cada arquivo será entregue uma única vez. Ex: 100 PDFs, cada um com QR único.')), this.poolFiles.length > 0 && m("div", {
      className: "MpAdmin-poolPending",
      style: {
        marginTop: 8
      }
    }, m("span", null, this.poolFiles.length, " ", this.t('files_selected') || 'arquivo(s) selecionado(s)'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.poolUploading,
      onclick: () => this.uploadAssets()
    }, m("i", {
      className: "fas fa-upload"
    }), " ", this.t('upload_pool') || 'Enviar pro pool')), this.assetsLoading ? m("div", {
      className: "MpAdmin-poolLoading helpText",
      style: {
        marginTop: 10
      }
    }, m("i", {
      className: "fas fa-circle-notch fa-spin"
    }), " ", this.t('loading') || 'Carregando…') : pool && pool.assets.length > 0 ? m("table", {
      className: "MpAdmin-poolTable",
      style: {
        marginTop: 10,
        width: '100%'
      }
    }, m("thead", null, m("tr", null, m("th", null, this.t('filename') || 'Arquivo'), m("th", null, this.t('size') || 'Tamanho'), m("th", null, this.t('status') || 'Status'), m("th", null, this.t('claimed_at') || 'Entregue em'), m("th", null))), m("tbody", null, pool.assets.map(a => m("tr", {
      key: a.id
    }, m("td", null, a.filename), m("td", null, this.formatSize(a.file_size)), m("td", null, a.claimed ? m("span", {
      className: "MpAdmin-pill MpAdmin-pill--claimed"
    }, this.t('claimed') || 'Entregue', a.order_id ? " #".concat(a.order_id) : '') : m("span", {
      className: "MpAdmin-pill MpAdmin-pill--available"
    }, this.t('available') || 'Disponível')), m("td", null, a.claimed_at ? new Date(a.claimed_at).toLocaleString() : '-'), m("td", null, !a.claimed && m("button", {
      type: "button",
      className: "Button Button--icon Button--danger",
      title: this.t('asset_delete'),
      onclick: () => this.deleteAsset(a.id)
    }, m("i", {
      className: "fas fa-trash"
    }))))))) : m("p", {
      className: "helpText",
      style: {
        marginTop: 10
      }
    }, this.t('pool_empty') || 'Pool vazio - envie arquivos acima.'));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/ProductFormModal', ProductFormModal);

/***/ },

/***/ "./src/admin/components/ProductInvitesModal.tsx"
/*!******************************************************!*\
  !*** ./src/admin/components/ProductInvitesModal.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductInvitesModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");






/**
 * Gerencia acesso a um produto privado:
 *  - Convites: gera/lista/revoga invite links shareable.
 *  - Grant direto: libera acesso instantâneo a um Flarum user (cria
 *    Order $0 com payment_method='grant'; o user já vê o produto, ganha
 *    license_key e composer require funciona).
 *
 * "Acessos" (lista de quem possui licença) reusa LicensesView com filtro
 * por produto — sem duplicar UI aqui.
 */
class ProductInvitesModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "invites", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "creating", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "granting", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "activeTab", 'invites');
    // Form: novo convite
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "formMaxUses", 1);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "formExpiresAt", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "formNote", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "formComp", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "formTrialDays", 0);
    // Form: grant direto
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "grantUsername", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "grantComp", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "grantTrialDays", 0);
  }
  oninit(vnode) {
    super.oninit(vnode);
    this.load();
  }
  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg MarketplaceProductInvitesModal';
  }
  title() {
    const t = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.invites.title');
    return t || "Convites - ".concat(this.attrs.product.name);
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.invites.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/products/".concat(this.attrs.product.id, "/invites"));
      this.invites = r.data || [];
    } catch (e) {
      this.invites = [];
    }
    this.loading = false;
    m.redraw();
  }
  content() {
    return m("div", {
      className: "MpAdminModal-inner"
    }, m("div", {
      className: "Modal-body"
    }, m("div", {
      className: "MarketplaceProductInvitesModal-tabs"
    }, m("button", {
      type: "button",
      class: this.activeTab === 'invites' ? 'active' : '',
      onclick: () => this.activeTab = 'invites'
    }, m("i", {
      className: "fas fa-link"
    }), " ", this.t('tab_invites') || 'Links de convite'), m("button", {
      type: "button",
      class: this.activeTab === 'grant' ? 'active' : '',
      onclick: () => this.activeTab = 'grant'
    }, m("i", {
      className: "fas fa-user-plus"
    }), " ", this.t('tab_grant') || 'Liberar usuário direto')), this.activeTab === 'invites' ? this.renderInvites() : this.renderGrant()), m("div", {
      className: "MpAdminModal-footer"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => this.hide()
    }, this.t('close') || 'Fechar')));
  }
  renderInvites() {
    var _this$attrs$product, _this$attrs$product$p, _this$attrs$product2;
    const isFreeProduct = !!((_this$attrs$product = this.attrs.product) != null && _this$attrs$product.is_open_source) || Number((_this$attrs$product$p = (_this$attrs$product2 = this.attrs.product) == null ? void 0 : _this$attrs$product2.price) != null ? _this$attrs$product$p : 0) === 0;
    return m("div", null, m("div", {
      className: "MarketplaceProductInvitesModal-newRow"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('max_uses') || 'Máx. usos'), m("input", {
      type: "number",
      min: "0",
      className: "FormControl",
      value: this.formMaxUses,
      oninput: e => this.formMaxUses = Number(e.target.value)
    }), m("small", {
      className: "helpText"
    }, this.t('max_uses_hint') || '0 = ilimitado')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('expires_at') || 'Expira em'), m("input", {
      type: "datetime-local",
      className: "FormControl",
      value: this.formExpiresAt,
      oninput: e => this.formExpiresAt = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('note') || 'Observação'), m("input", {
      className: "FormControl",
      placeholder: this.t('note_placeholder') || 'Ex: Cliente Acme',
      value: this.formNote,
      oninput: e => this.formNote = e.target.value
    })), m("div", {
      className: "Form-group",
      style: {
        alignSelf: 'flex-end'
      }
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.creating,
      onclick: () => this.createInvite()
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('create') || 'Gerar convite'))), !isFreeProduct && m("div", {
      className: "MarketplaceProductInvitesModal-modeRow"
    }, m("label", {
      className: "MarketplaceProductInvitesModal-modeOpt"
    }, m("input", {
      type: "checkbox",
      checked: this.formComp,
      onchange: e => {
        this.formComp = e.target.checked;
        if (this.formComp) this.formTrialDays = 0; // exclusivos
      }
    }), m("div", null, m("strong", null, this.t('comp_label') || 'Presentear'), m("small", null, this.t('comp_hint') || 'Cria pedido $0 mesmo sendo pago - cliente recebe licença vitalícia de graça.'))), m("div", {
      className: "MarketplaceProductInvitesModal-trialField"
    }, m("label", null, this.t('trial_days') || 'Dias de teste'), m("input", {
      type: "number",
      min: "0",
      max: "365",
      className: "FormControl",
      value: this.formTrialDays,
      disabled: this.formComp,
      oninput: e => this.formTrialDays = Math.max(0, Math.min(365, Number(e.target.value) || 0))
    }), m("small", {
      className: "helpText"
    }, this.t('trial_days_hint') || '0 = sem trial. >0: pedido $0 com licença que expira em N dias; cliente decide comprar depois.'))), this.loading ? m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_4___default()), null) : this.invites.length === 0 ? m("p", {
      style: {
        color: 'var(--mp-muted)',
        textAlign: 'center',
        padding: 24
      }
    }, this.t('empty') || 'Nenhum convite gerado ainda.') : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_url') || 'URL'), m("th", null, this.t('col_mode') || 'Modo'), m("th", null, this.t('col_status') || 'Status'), m("th", null, this.t('col_uses') || 'Usos'), m("th", null, this.t('col_expires') || 'Expira'), m("th", null, this.t('col_note') || 'Obs.'), m("th", null))), m("tbody", null, this.invites.map(i => this.renderInviteRow(i)))));
  }
  renderInviteRow(i) {
    const statusLabel = {
      available: this.t('status_available') || 'Ativo',
      expired: this.t('status_expired') || 'Expirado',
      exhausted: this.t('status_exhausted') || 'Esgotado',
      revoked: this.t('status_revoked') || 'Revogado'
    };
    const usesLabel = i.max_uses === 0 ? "".concat(i.used_count, " / \u221E") : "".concat(i.used_count, " / ").concat(i.max_uses);

    // Modo do invite: comp ganha de trial; ambos sobrepõem o preço.
    let modeBadge = null;
    if (i.comp) {
      modeBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--private"
      }, m("i", {
        className: "fas fa-gift"
      }), " ", this.t('mode_comp') || 'Presente');
    } else if ((i.trial_days || 0) > 0) {
      modeBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--available"
      }, m("i", {
        className: "fas fa-clock"
      }), " ", this.t('mode_trial', {
        days: i.trial_days
      }) || "Trial ".concat(i.trial_days, "d"));
    } else {
      modeBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--disabled"
      }, this.t('mode_normal') || 'Normal');
    }
    return m("tr", {
      key: i.id
    }, m("td", {
      style: {
        maxWidth: 280
      }
    }, i.url ? m("code", {
      style: {
        fontSize: 11,
        wordBreak: 'break-all'
      }
    }, i.url) : m("span", {
      style: {
        fontSize: 11,
        color: 'var(--mp-muted)'
      }
    }, "\u2014")), m("td", null, modeBadge), m("td", null, m("span", {
      className: 'MarketplaceBadge MarketplaceBadge--' + i.status
    }, statusLabel[i.status] || i.status)), m("td", null, usesLabel), m("td", null, i.expires_at ? new Date(i.expires_at).toLocaleString() : '-'), m("td", null, i.note || '-'), m("td", {
      style: {
        textAlign: 'right'
      }
    }, i.url && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-copy",
      title: this.t('copy') || 'Copiar URL',
      onclick: () => {
        var _navigator$clipboard;
        (_navigator$clipboard = navigator.clipboard) == null || _navigator$clipboard.writeText(i.url);
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'success'
        }, this.t('copied') || 'URL copiada');
      }
    }), i.status !== 'revoked' && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-ban",
      title: this.t('revoke') || 'Revogar',
      onclick: () => this.revokeInvite(i.id)
    })));
  }
  renderGrant() {
    var _this$attrs$product3, _this$attrs$product$p2, _this$attrs$product4;
    // Hint depende do produto:
    //  - Grátis: cria Order $0 imediato (acesso de cortesia)
    //  - Pago: só registra permissão; cliente compra normal
    const isFree = !!((_this$attrs$product3 = this.attrs.product) != null && _this$attrs$product3.is_open_source) || Number((_this$attrs$product$p2 = (_this$attrs$product4 = this.attrs.product) == null ? void 0 : _this$attrs$product4.price) != null ? _this$attrs$product$p2 : 0) === 0;
    const hint = isFree ? this.t('grant_hint_free') || 'Produto gratuito: o usuário recebe um pedido de cortesia ($0) com licença ativa imediatamente.' : this.t('grant_hint_paid') || 'Produto pago: o usuário ganha permissão de visualizar e comprar (não recebe de graça). Use "Convite link" se preferir gerar um link compartilhável.';
    return m("div", {
      className: "MarketplaceProductInvitesModal-grant"
    }, m("p", {
      className: "helpText"
    }, hint), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('grant_user') || 'Usuário (username ou email)'), m("input", {
      className: "FormControl",
      value: this.grantUsername,
      placeholder: this.t('grant_user_placeholder') || 'Ex: cliente-acme',
      oninput: e => this.grantUsername = e.target.value
    })), !isFree && m("div", {
      className: "MarketplaceProductInvitesModal-modeRow"
    }, m("label", {
      className: "MarketplaceProductInvitesModal-modeOpt"
    }, m("input", {
      type: "checkbox",
      checked: this.grantComp,
      onchange: e => {
        this.grantComp = e.target.checked;
        if (this.grantComp) this.grantTrialDays = 0;
      }
    }), m("div", null, m("strong", null, this.t('comp_label') || 'Presentear'), m("small", null, this.t('comp_hint_grant') || 'Pedido $0 mesmo sendo pago - licença vitalícia.'))), m("div", {
      className: "MarketplaceProductInvitesModal-trialField"
    }, m("label", null, this.t('trial_days') || 'Dias de teste'), m("input", {
      type: "number",
      min: "0",
      max: "365",
      className: "FormControl",
      value: this.grantTrialDays,
      disabled: this.grantComp,
      oninput: e => this.grantTrialDays = Math.max(0, Math.min(365, Number(e.target.value) || 0))
    }))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.granting,
      disabled: !this.grantUsername.trim(),
      onclick: () => this.grant()
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('grant_action') || 'Liberar acesso'));
  }
  async createInvite() {
    if (this.creating) return;
    this.creating = true;
    try {
      var _navigator$clipboard2;
      const body = {
        max_uses: this.formMaxUses,
        note: this.formNote,
        comp: this.formComp,
        trial_days: this.formComp ? 0 : this.formTrialDays
      };
      if (this.formExpiresAt) body.expires_at = this.formExpiresAt;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/products/".concat(this.attrs.product.id, "/invites"), body);
      this.invites.unshift(r.data);
      this.formNote = '';
      this.formExpiresAt = '';
      this.formComp = false;
      this.formTrialDays = 0;
      // Copia automático na criação — UX padrão de "share link" deixa o
      // admin pronto pra colar no canal de comunicação dele.
      (_navigator$clipboard2 = navigator.clipboard) == null || _navigator$clipboard2.writeText(r.data.url);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('created_copied') || 'Convite gerado e URL copiada');
    } catch (e) {
      var _e$response;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'Erro');
    } finally {
      this.creating = false;
      m.redraw();
    }
  }
  async revokeInvite(id) {
    if (!confirm(this.t('revoke_confirm') || 'Revogar este convite?')) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(this.attrs.product.id, "/invites/").concat(id));
      const r = this.invites.find(x => x.id === id);
      if (r) {
        r.status = 'revoked';
        r.revoked_at = new Date().toISOString();
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('revoked') || 'Convite revogado');
      m.redraw();
    } catch (e) {
      var _e$response2;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'Erro');
    }
  }
  async grant() {
    if (this.granting || !this.grantUsername.trim()) return;
    this.granting = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/products/".concat(this.attrs.product.id, "/grants"), {
        username: this.grantUsername.trim(),
        comp: this.grantComp,
        trial_days: this.grantComp ? 0 : this.grantTrialDays
      });
      const mode = r.data.mode;
      let msg;
      if (r.data.duplicate) {
        msg = this.t('grant_duplicate') || "Usu\xE1rio ".concat(r.data.username, " j\xE1 tinha acesso.");
      } else if (mode === 'comp') {
        msg = this.t('grant_success_comp') || "Extens\xE3o presenteada a ".concat(r.data.username, ".");
      } else if (mode === 'trial') {
        msg = this.t('grant_success_trial') || "Trial liberado para ".concat(r.data.username, ".");
      } else if (mode === 'paid') {
        msg = this.t('grant_success_paid') || "Permiss\xE3o liberada - ".concat(r.data.username, " agora pode comprar.");
      } else {
        msg = this.t('grant_success_free') || "Acesso entregue a ".concat(r.data.username, ".");
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: r.data.duplicate ? 'warning' : 'success'
      }, msg);
      this.grantUsername = '';
      this.grantComp = false;
      this.grantTrialDays = 0;
    } catch (e) {
      var _e$response3;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, (e == null || (_e$response3 = e.response) == null ? void 0 : _e$response3.error) || 'Erro');
    } finally {
      this.granting = false;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/ProductInvitesModal', ProductInvitesModal);

/***/ },

/***/ "./src/admin/components/SigningKeyCard.tsx"
/*!*************************************************!*\
  !*** ./src/admin/components/SigningKeyCard.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SigningKeyCard)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../common/components/ConfirmModal */ "./src/common/components/ConfirmModal.tsx");
/* harmony import */ var _SigningKeyRevealModal__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./SigningKeyRevealModal */ "./src/admin/components/SigningKeyRevealModal.tsx");





const t = (key, fallback) => flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + key) || fallback;

/**
 * Card admin do estado da chave de assinatura de licenças. Mostra se
 * libsodium AEAD está disponível e se `marketplace_key` foi colada em
 * config.php; oferece gerar um segredo novo para o admin colar à mão.
 *
 * Espelha o EncryptionCard da extensão "verified", mas aqui o segredo é
 * simétrico: nada é persistido — o controller só devolve um valor aleatório.
 */
class SigningKeyCard {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "generating", false);
  }
  oninit() {
    this.refresh();
  }
  async refresh() {
    this.loading = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/admin/signing-key');
      this.status = r && r.data || null;
    } catch (e) {
      this.status = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  view() {
    return m("section", {
      className: "MarketplaceSettings-section"
    }, m("h3", null, m("i", {
      className: "fas fa-key",
      style: {
        marginRight: 8,
        color: 'var(--primary-color)'
      }
    }), t('signing_key', 'Chave de assinatura de licenças')), m("p", {
      className: "helpText",
      style: {
        marginTop: 0
      }
    }, t('signing_key_hint', 'O par Ed25519 que assina as respostas de /license/check é guardado cifrado. A chave que protege esse cofre é derivada de `marketplace_key` em config.php - um segredo fora do banco de dados.')), this.loading ? m("p", {
      className: "helpText"
    }, t('signing_key_loading', 'Carregando…')) : this.body());
  }
  body() {
    const s = this.status;
    if (!s) {
      return m("div", {
        className: "Alert Alert--error"
      }, t('signing_key_status_unknown', 'Não foi possível carregar o estado da chave.'));
    }
    if (!s.aead_available) {
      return m("div", {
        className: "Alert Alert--error"
      }, t('signing_key_aead_missing', 'A extensão libsodium (XChaCha20-Poly1305) não está disponível neste servidor - o par de chaves não pode ser cifrado.'));
    }
    return m('[', null, m("div", {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px',
        marginBottom: 12
      }
    }, this.badge(t('signing_key_badge_aead', 'libsodium AEAD'), true), this.badge(t('signing_key_badge_key', 'marketplace_key em config.php'), s.key_present)), s.healthy ? m("div", {
      className: "Alert Alert--success"
    }, t('signing_key_status_strong', 'Modo forte: a chave de envelope é derivada de `marketplace_key`. Ler a tabela settings não basta para extrair a chave secreta.')) : m("div", {
      className: "Alert Alert--warning"
    }, t('signing_key_status_legacy', 'Modo legado: sem `marketplace_key`, a chave de envelope é derivada da URL pública do fórum - um valor conhecido. Gere uma chave e cole-a em config.php para fechar essa brecha.')), m("div", {
      className: "Form-group",
      style: {
        marginTop: 12
      }
    }, m("button", {
      type: "button",
      className: 'Button ' + (s.key_present ? '' : 'Button--primary'),
      disabled: this.generating,
      onclick: () => this.onGenerate()
    }, m("i", {
      className: this.generating ? 'fas fa-circle-notch fa-spin' : 'fas fa-key'
    }), ' ', s.key_present ? t('signing_key_rotate', 'Gerar nova chave') : t('signing_key_generate', 'Gerar chave'))));
  }
  badge(label, ok) {
    return m("span", {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '4px',
        fontSize: '13px',
        fontWeight: 600,
        background: ok ? 'rgba(40, 167, 69, 0.12)' : 'rgba(220, 53, 69, 0.12)',
        color: ok ? '#1e7e34' : '#b02a37'
      }
    }, m("i", {
      className: 'fas fa-' + (ok ? 'check' : 'times')
    }), label, ' - ', ok ? t('signing_key_present', 'presente') : t('signing_key_absent', 'ausente'));
  }
  onGenerate() {
    if (this.generating) return;
    if (this.status && this.status.key_present) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_3__["default"], {
        title: t('signing_key_rotate_confirm_title', 'Gerar uma chave nova?'),
        message: t('signing_key_rotate_confirm', 'Já existe uma `marketplace_key`. Se você colar um valor diferente em config.php, o par Ed25519 atual fica ilegível e um novo é gerado - a chave pública já distribuída aos clientes deixa de validar. Só prossiga se for realmente rotacionar.'),
        confirmLabel: t('signing_key_rotate', 'Gerar nova chave'),
        danger: true,
        onConfirm: () => this.runGenerate()
      });
      return;
    }
    this.runGenerate();
  }
  async runGenerate() {
    this.generating = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('POST', '/marketplace/admin/signing-key');
      const d = r && r.data || {};
      if (d.key) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_SigningKeyRevealModal__WEBPACK_IMPORTED_MODULE_4__["default"], {
          generatedKey: d.key,
          configKey: d.config_key || 'marketplace_key',
          rotation: !!d.rotation
        });
      }
    } catch (e) {
      /* api() já loga e alerta erros de rede; 4xx cai aqui sem alarde. */
    } finally {
      this.generating = false;
      m.redraw();
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/SigningKeyCard', SigningKeyCard);

/***/ },

/***/ "./src/admin/components/SigningKeyRevealModal.tsx"
/*!********************************************************!*\
  !*** ./src/admin/components/SigningKeyRevealModal.tsx ***!
  \********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SigningKeyRevealModal)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Modal */ "flarum/common/components/Modal");
/* harmony import */ var flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);




const t = (key, fallback) => flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + key) || fallback;

/**
 * Diálogo de exibição única do segredo `marketplace_key` recém-gerado. O
 * valor só existe em `this.attrs` enquanto o modal vive; ao fechar é
 * higienizado, e o handler de `pagehide` cobre o caso de restauração via
 * BFCache (Firefox/Safari) — navegar "voltar" não re-expõe a chave.
 */
class SigningKeyRevealModal extends (flarum_common_components_Modal__WEBPACK_IMPORTED_MODULE_2___default()) {
  constructor() {
    super(...arguments);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "copied", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "pageHideHandler", void 0);
  }
  className() {
    return 'Modal--medium MpAdminModal MpAdminModal--md SigningKeyRevealModal';
  }
  title() {
    return t('signing_key_reveal_title', 'Chave gerada - cole em config.php');
  }
  oncreate(vnode) {
    super.oncreate(vnode);
    this.pageHideHandler = e => {
      if (e.persisted) this.scrub();
    };
    window.addEventListener('pagehide', this.pageHideHandler);
  }
  onremove(vnode) {
    this.scrub();
    if (this.pageHideHandler) {
      window.removeEventListener('pagehide', this.pageHideHandler);
      this.pageHideHandler = undefined;
    }
    super.onremove(vnode);
  }
  scrub() {
    if (this.attrs && this.attrs.generatedKey) this.attrs.generatedKey = '';
  }
  content() {
    const key = this.attrs.generatedKey || '';
    const snippet = key ? "'".concat(this.attrs.configKey, "' => '").concat(key, "',") : '';
    return m("div", {
      className: "MpAdminModal-inner"
    }, m("div", {
      className: "Modal-body"
    }, m("p", null, t('signing_key_reveal_intro', 'Adicione a linha abaixo ao array de config.php do Flarum (na raiz da instalação) e salve o arquivo. Esta chave NÃO será mostrada de novo.')), this.attrs.rotation && m("div", {
      className: "Alert Alert--warning"
    }, t('signing_key_reveal_rotation', 'Rotação: ao salvar uma chave diferente da atual, o par Ed25519 existente é descartado e um novo é gerado na próxima assinatura - clientes com a chave pública antiga param de validar.')), m("div", {
      className: "Alert Alert--error"
    }, m("strong", null, t('signing_key_reveal_warning_title', 'Guarde com cuidado')), m("p", {
      style: {
        margin: '4px 0 0'
      }
    }, t('signing_key_reveal_warning', 'Quem tiver esta chave somada à tabela settings consegue forjar respostas de verificação de licença. Não a comite no git nem a cole em canais inseguros.'))), m("label", {
      style: {
        display: 'block',
        fontWeight: 600,
        marginTop: 12
      }
    }, t('signing_key_reveal_snippet_label', 'Linha para config.php')), m("pre", {
      style: {
        padding: '10px 12px',
        background: 'var(--control-bg, rgba(0,0,0,0.05))',
        borderRadius: '4px',
        overflowX: 'auto',
        userSelect: 'all'
      }
    }, m("code", null, snippet))), m("div", {
      className: "MpAdminModal-footer"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      icon: "fas fa-copy",
      onclick: () => this.copy(snippet)
    }, this.copied ? t('signing_key_reveal_copied', 'Copiado!') : t('signing_key_reveal_copy', 'Copiar')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      onclick: () => this.hide()
    }, t('signing_key_reveal_close', 'Fechar'))));
  }
  copy(snippet) {
    if (!snippet || !navigator.clipboard) return;
    navigator.clipboard.writeText(snippet).then(() => {
      this.copied = true;
      m.redraw();
      setTimeout(() => {
        this.copied = false;
        m.redraw();
      }, 2000);
    }, () => {
      /* clipboard negado — o usuário ainda pode selecionar o texto manualmente */
    });
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/SigningKeyRevealModal', SigningKeyRevealModal);

/***/ },

/***/ "./src/admin/components/views/BooksView.tsx"
/*!**************************************************!*\
  !*** ./src/admin/components/views/BooksView.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ BooksView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _BookFormModal__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../BookFormModal */ "./src/admin/components/BookFormModal.tsx");






/**
 * Admin de livros: lista o catálogo e abre o BookFormModal para editar os
 * metadados. A venda é um produto digital ligado ao livro ("Criar produto",
 * dentro do modal); o arquivo (PDF/epub) é enviado depois na aba Produtos,
 * reusando o upload seguro existente.
 */
class BooksView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "books", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draftTitle", '');
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.books.' + k, vars);
  }
  async load() {
    this.loading = true;
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/books');
      this.books = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.books = [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('load_failed'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  openBook(book) {
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_BookFormModal__WEBPACK_IMPORTED_MODULE_5__["default"], {
      book,
      onSaved: () => this.load()
    });
  }
  async createBook() {
    const title = this.draftTitle.trim();
    if (!title) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('title_required'));
      return;
    }
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/books', {
        title
      });
      this.draftTitle = '';
      await this.load();
      if (r != null && (_r$data2 = r.data) != null && _r$data2.id) this.openBook({
        id: r.data.id,
        title,
        format: 'ebook',
        active: true
      });
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    }
  }
  async deleteBook(id) {
    if (!confirm(this.t('confirm_delete'))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/admin/books/".concat(id));
      this.load();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('delete_failed'));
    }
  }
  view() {
    return m('[', null, m("h2", null, this.t('title')), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('intro')), m("div", {
      className: "MarketplaceAdmin-newCategory"
    }, m("input", {
      className: "FormControl",
      placeholder: this.t('new_book_title'),
      value: this.draftTitle,
      oninput: e => this.draftTitle = e.target.value
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      disabled: !this.draftTitle.trim(),
      onclick: () => this.createBook()
    }, this.t('create'))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    }) : this.books.length === 0 ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, this.t('empty')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_title')), m("th", null, this.t('col_authors')), m("th", null, this.t('col_format')), m("th", null, this.t('col_products')), m("th", null, this.t('col_active')), m("th", null))), m("tbody", null, this.books.map(b => m("tr", {
      key: b.id
    }, m("td", null, b.title), m("td", null, b.authors || '-'), m("td", null, b.format), m("td", null, b.product_count), m("td", null, b.active ? m("i", {
      className: "fas fa-check"
    }) : m("i", {
      className: "fas fa-times"
    })), m("td", null, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon",
      icon: "fas fa-edit",
      onclick: () => this.openBook(b)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon",
      icon: "fas fa-trash",
      onclick: () => this.deleteBook(b.id)
    })))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/BooksView', BooksView);

/***/ },

/***/ "./src/admin/components/views/BundlesView.tsx"
/*!****************************************************!*\
  !*** ./src/admin/components/views/BundlesView.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ BundlesView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var _BundleFormModal__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../BundleFormModal */ "./src/admin/components/BundleFormModal.tsx");









class BundlesView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "bundles", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "productOpts", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.bundles.' + k, vars);
  }
  oninit() {
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _b$data, _p$data;
      const _await$Promise$all = await Promise.all([(0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/admin/bundles'), (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/admin/products')]),
        _await$Promise$all2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_await$Promise$all, 2),
        b = _await$Promise$all2[0],
        p = _await$Promise$all2[1];
      this.bundles = (_b$data = b.data) != null ? _b$data : [];
      this.productOpts = ((_p$data = p.data) != null ? _p$data : []).filter(x => !x.billing_cycle || x.billing_cycle === 'one_time').map(x => ({
        id: x.id,
        name: x.name,
        price: x.price,
        type: x.type
      }));
    } catch (e) {
      // Falha ao listar — mantém [] mas loga pra admin saber que o backend
      // está com problema (antes era invisível e parecia "loja vazia").
      console.warn('[marketplace admin] bundles list failed:', e);
      this.bundles = [];
    }
    this.loading = false;
    m.redraw();
  }
  openForm(bundle) {
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show(_BundleFormModal__WEBPACK_IMPORTED_MODULE_8__["default"], {
      bundle,
      productOpts: this.productOpts,
      onSaved: () => this.load()
    });
  }
  async toggleActive(b) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('PATCH', "/marketplace/admin/bundles/".concat(b.id), {
        active: !b.active
      });
      b.active = !b.active;
      m.redraw();
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'toggle_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('err_' + code) || this.t('error') || 'Erro');
    }
  }
  async remove(b) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_7__.confirmAsync)({
      title: this.t('confirm_delete_title') || 'Excluir bundle',
      message: this.t('confirm_delete') || "Excluir o bundle \"".concat(b.name, "\"? Esta a\xE7\xE3o n\xE3o pode ser desfeita."),
      confirmLabel: this.t('confirm_delete_action') || 'Excluir',
      danger: true
    });
    if (!ok) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('DELETE', "/marketplace/admin/bundles/".concat(b.id));
      this.bundles = this.bundles.filter(x => x.id !== b.id);
      m.redraw();
    } catch (e) {
      var _e$response2;
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'delete_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('err_' + code) || this.t('error') || 'Erro');
    }
  }
  formatMoney(v) {
    var _app$data$settings;
    const symbol = ((_app$data$settings = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().data).settings) == null ? void 0 : _app$data$settings['marketplace.currency_symbol']) || 'R$';
    return "".concat(symbol, " ").concat(Number(v).toFixed(2));
  }

  /**
   * Warning visível na linha do bundle quando ele NÃO aparece na loja.
   * Mostra o motivo exato (toggle global desativado, produto inativo, etc)
   * pra admin saber o que ajustar.
   */
  renderHiddenWarning(reasons) {
    const labels = {
      bundle_inactive: this.t('hidden_bundle_inactive') || 'Bundle marcado como inativo',
      physical_disabled: this.t('hidden_physical_disabled') || 'Físico desativado',
      digital_disabled: this.t('hidden_digital_disabled') || 'Digital desativado',
      pool_disabled: this.t('hidden_pool_disabled') || 'Pool desativado',
      composer_disabled: this.t('hidden_composer_disabled') || 'Composer desativado',
      product_inactive: this.t('hidden_product_inactive') || 'Produto inativo'
    };
    return m("div", {
      className: "MpBundleHidden",
      title: this.t('hidden_in_shop_hint') || 'Não aparece na loja'
    }, m("i", {
      className: "fas fa-eye-slash"
    }), m("div", null, m("strong", null, this.t('hidden_in_shop') || 'Oculto na loja'), m("ul", null, reasons.map(r => {
      const _r$split = r.split(':'),
        _r$split2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_r$split, 2),
        kind = _r$split2[0],
        name = _r$split2[1];
      const label = labels[kind] || kind;
      return m("li", {
        key: r
      }, label, name ? " - ".concat(name) : '');
    }))));
  }
  view() {
    return m("div", {
      className: "MarketplaceAdmin-bundles"
    }, m("div", {
      className: "MarketplaceAdmin-pageHead"
    }, m("div", null, m("h2", null, this.t('title') || 'Pacotes (bundles)'), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('help') || 'Combine 2 ou mais produtos one-time num pacote vendido por preço único. No checkout, o preço é rateado proporcionalmente entre os produtos do pacote.')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--primary",
      onclick: () => this.openForm(null)
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('new') || 'Novo pacote')), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: 'table',
      rows: 5
    }) : this.bundles.length === 0 ? this.renderEmpty() : this.renderTable());
  }
  renderTable() {
    return m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_name') || 'Nome'), m("th", null, this.t('col_products') || 'Produtos'), m("th", null, this.t('col_list') || 'Soma'), m("th", null, this.t('col_price') || 'Preço'), m("th", null, this.t('col_savings') || 'Economia'), m("th", null, this.t('col_active') || 'Ativo'), m("th", null))), m("tbody", null, this.bundles.map(b => {
      const savings = b.products_total - b.price;
      const pct = b.products_total > 0 ? Math.round(savings / b.products_total * 100) : 0;
      return m("tr", {
        key: b.id,
        class: b.hidden_in_shop ? 'MpBundleRow--hidden' : ''
      }, m("td", null, m("strong", null, b.name), m("div", null, m("code", {
        className: "MpAdmin-code"
      }, b.slug)), b.hidden_in_shop && this.renderHiddenWarning(b.hidden_reasons || [])), m("td", null, m("ul", {
        className: "MarketplaceAdmin-bundleProductsCol"
      }, b.products.map(p => m("li", {
        key: p.id
      }, p.name, " ", p.quantity > 1 && m("small", null, "\xD7", p.quantity))))), m("td", null, this.formatMoney(b.products_total)), m("td", null, m("strong", null, this.formatMoney(b.price))), m("td", null, savings > 0 ? m("span", {
        className: "MarketplaceAdmin-chip MarketplaceAdmin-chip--ok"
      }, this.formatMoney(savings), " \xB7 ", pct, "%") : '-'), m("td", null, m("label", {
        className: "MarketplaceAdmin-switch"
      }, m("input", {
        type: "checkbox",
        checked: b.active,
        onchange: () => this.toggleActive(b)
      }), m("span", null))), m("td", {
        className: "MarketplaceAdmin-rowActions"
      }, m("button", {
        type: "button",
        className: "Button Button--link",
        title: this.t('edit') || 'Editar',
        onclick: () => this.openForm(b)
      }, m("i", {
        className: "fas fa-pen"
      })), m("button", {
        type: "button",
        className: "Button Button--link",
        title: this.t('delete') || 'Excluir',
        onclick: () => this.remove(b)
      }, m("i", {
        className: "fas fa-trash"
      }))));
    })));
  }
  renderEmpty() {
    return m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__["default"], {
      icon: "fa-boxes",
      title: this.t('empty_title') || 'Nenhum pacote ainda',
      description: this.t('empty_hint') || 'Crie pacotes combinando 2 ou mais produtos com preço único - ótimo pra "combos" e bundles promocionais.',
      cta: {
        label: this.t('create_first') || 'Criar primeiro pacote',
        icon: 'fa-plus',
        onclick: () => this.openForm(null)
      }
    });
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/BundlesView', BundlesView);

/***/ },

/***/ "./src/admin/components/views/CategoriesView.tsx"
/*!*******************************************************!*\
  !*** ./src/admin/components/views/CategoriesView.tsx ***!
  \*******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CategoriesView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");





class CategoriesView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "categories", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", {
      name: '',
      type: 'physical',
      parent_id: 0,
      sort_order: 0
    });
  }
  oninit() {
    this.load();
  }
  async load() {
    this.loading = true;
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/categories');
      this.categories = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      console.warn('[marketplace admin] categories load failed:', e);
      this.categories = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async create() {
    if (!this.draft.name) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/categories', this.draft);
      this.draft = {
        name: '',
        type: 'physical',
        parent_id: 0,
        sort_order: 0
      };
      this.load();
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'create_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.err_' + code, {
        fallback: 'Falha ao criar categoria.'
      }));
    }
  }
  async update(c) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/categories/".concat(c.id), c);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.saved'));
    } catch (e) {
      var _e$response2;
      // Antes mostrava "saved" mesmo em falha — agora informa o erro real.
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'update_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.err_' + code, {
        fallback: 'Falha ao salvar categoria.'
      }));
    }
  }
  async remove(id) {
    if (!confirm(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.confirm_delete'))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/admin/categories/".concat(id));
      this.load();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.has_products'));
    }
  }
  view() {
    return m('[', null, m("h2", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.title')), m("div", {
      className: "MarketplaceAdmin-newCategory"
    }, m("input", {
      className: "FormControl",
      placeholder: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.name'),
      value: this.draft.name,
      oninput: e => this.draft.name = e.target.value
    }), m("select", {
      className: "FormControl",
      value: this.draft.type,
      onchange: e => this.draft.type = e.target.value
    }, m("option", {
      value: "physical"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.type_physical')), m("option", {
      value: "digital"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.type_digital'))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      onclick: () => this.create()
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.add'))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.name')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.type')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.products')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.order')), m("th", null))), m("tbody", null, this.categories.map(c => m("tr", {
      key: c.id
    }, m("td", null, c.id), m("td", null, m("input", {
      className: "FormControl",
      value: c.name,
      oninput: e => c.name = e.target.value
    })), m("td", null, m("select", {
      className: "FormControl",
      value: c.type,
      onchange: e => c.type = e.target.value
    }, m("option", {
      value: "physical"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.type_physical')), m("option", {
      value: "digital"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.categories.type_digital')))), m("td", null, c.products_count), m("td", null, m("input", {
      className: "FormControl",
      type: "number",
      value: c.sort_order,
      oninput: e => c.sort_order = Number(e.target.value)
    })), m("td", null, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-save",
      onclick: () => this.update(c)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--icon",
      icon: "fas fa-trash",
      onclick: () => this.remove(c.id)
    })))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/CategoriesView', CategoriesView);

/***/ },

/***/ "./src/admin/components/views/CollectionsView.tsx"
/*!********************************************************!*\
  !*** ./src/admin/components/views/CollectionsView.tsx ***!
  \********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CollectionsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");






/**
 * Coleções curadas: lista + form inline (nome, descrição, ativa) + seletor de
 * produtos (dropdown com busca -> lista ordenada, sem digitar IDs). Consome o
 * CRUD admin; a ordem da lista vira a posição no pivot.
 */
class CollectionsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "rows", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "productOpts", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "editing", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "pick", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "search", '');
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.collections.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _c$data, _p$data;
      const _await$Promise$all = await Promise.all([(0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/collections'), (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/products')]),
        _await$Promise$all2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_await$Promise$all, 2),
        c = _await$Promise$all2[0],
        p = _await$Promise$all2[1];
      this.rows = (_c$data = c.data) != null ? _c$data : [];
      this.productOpts = ((_p$data = p.data) != null ? _p$data : []).map(x => ({
        id: x.id,
        name: x.name,
        type: x.type
      }));
    } catch (_unused) {
      this.rows = [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  blank() {
    return {
      id: 0,
      name: '',
      description: '',
      active: true,
      product_ids: []
    };
  }
  edit(row) {
    var _row$description, _row$product_ids;
    this.pick = 0;
    this.search = '';
    this.editing = row ? {
      id: row.id,
      name: row.name,
      description: (_row$description = row.description) != null ? _row$description : '',
      active: !!row.active,
      product_ids: ((_row$product_ids = row.product_ids) != null ? _row$product_ids : []).slice()
    } : this.blank();
    m.redraw();
  }
  productName(id) {
    const p = this.productOpts.find(x => x.id === id);
    return p ? p.name : '#' + id;
  }
  addProduct() {
    const id = Number(this.pick) || 0;
    if (!id || this.editing.product_ids.includes(id)) return;
    this.editing.product_ids.push(id);
    this.pick = 0;
    this.search = '';
  }
  removeProduct(id) {
    this.editing.product_ids = this.editing.product_ids.filter(x => x !== id);
  }
  moveProduct(idx, dir) {
    const arr = this.editing.product_ids;
    const to = idx + dir;
    if (to < 0 || to >= arr.length) return;
    var _ref = [arr[to], arr[idx]];
    arr[idx] = _ref[0];
    arr[to] = _ref[1];
  }
  async save() {
    if (!this.editing || this.editing.name.trim() === '') {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('name_required'));
      return;
    }
    this.saving = true;
    const payload = {
      name: this.editing.name.trim(),
      description: this.editing.description,
      active: this.editing.active,
      product_ids: this.editing.product_ids
    };
    const id = Number(this.editing.id) || 0;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)(id > 0 ? 'PATCH' : 'POST', '/marketplace/admin/collections' + (id > 0 ? '/' + id : ''), payload);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      this.editing = null;
      await this.load();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('save_error'));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  async remove(row) {
    if (!confirm(this.t('delete_confirm', {
      name: row.name
    }))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', '/marketplace/admin/collections/' + row.id);
      await this.load();
    } catch (_unused3) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('save_error'));
    }
  }
  view() {
    return m("div", {
      className: "MpCollections"
    }, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, this.t('title')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      onclick: () => this.edit(null)
    }, this.t('new')))), this.editing && this.renderForm(), this.loading ? m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_3___default()), null) : this.rows.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('empty')) : m("div", {
      className: "MpCollections-list"
    }, this.rows.map(c => m("div", {
      className: "MpCollections-row",
      key: c.id
    }, m("div", {
      className: "MpCollections-info"
    }, m("strong", null, c.name), !c.active && m("span", {
      className: "MpCollections-inactive"
    }, " \xB7 ", this.t('inactive')), m("small", null, ' ', "\xB7 ", this.t('count', {
      n: c.count
    }), " \xB7 /", c.slug)), m("div", {
      className: "MpCollections-actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--small",
      icon: "fas fa-pen",
      onclick: () => this.edit(c)
    }, this.t('edit')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--small Button--danger",
      icon: "fas fa-trash",
      onclick: () => this.remove(c)
    }, this.t('delete')))))));
  }
  renderForm() {
    const f = this.editing;
    const chosen = new Set(f.product_ids);
    const term = this.search.trim().toLowerCase();
    const available = this.productOpts.filter(p => !chosen.has(p.id)).filter(p => term === '' || p.name.toLowerCase().includes(term));
    return m("form", {
      className: "MpCollections-form",
      onsubmit: e => {
        e.preventDefault();
        this.save();
      }
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('name')), m("input", {
      className: "FormControl",
      value: f.name,
      oninput: e => f.name = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('description')), m("textarea", {
      className: "FormControl",
      rows: "2",
      value: f.description,
      oninput: e => f.description = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('products_label')), m("div", {
      className: "MpCollections-picker"
    }, m("input", {
      className: "FormControl MpCollections-pickerSearch",
      placeholder: this.t('search_products'),
      value: this.search,
      oninput: e => this.search = e.target.value
    }), m("div", {
      className: "MpCollections-pickerAdd"
    }, m("select", {
      className: "FormControl",
      value: this.pick,
      "aria-label": this.t('select_product'),
      onchange: e => this.pick = Number(e.target.value)
    }, [m("option", {
      key: "__none",
      value: "0"
    }, this.t('select_product')), ...available.map(p => m("option", {
      key: p.id,
      value: p.id
    }, p.name))]), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      type: "button",
      className: "Button",
      icon: "fas fa-plus",
      disabled: !this.pick,
      onclick: () => this.addProduct()
    }, this.t('add_product')))), f.product_ids.length === 0 ? m("small", {
      className: "helpText"
    }, this.t('no_products_selected')) : m("ol", {
      className: "MpCollections-chosen"
    }, f.product_ids.map((id, idx) => m("li", {
      className: "MpCollections-chosenItem",
      key: id
    }, m("span", {
      className: "MpCollections-chosenName"
    }, this.productName(id)), m("span", {
      className: "MpCollections-chosenActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      type: "button",
      className: "Button Button--icon Button--small",
      icon: "fas fa-arrow-up",
      disabled: idx === 0,
      onclick: () => this.moveProduct(idx, -1),
      title: this.t('move_up')
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      type: "button",
      className: "Button Button--icon Button--small",
      icon: "fas fa-arrow-down",
      disabled: idx === f.product_ids.length - 1,
      onclick: () => this.moveProduct(idx, 1),
      title: this.t('move_down')
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      type: "button",
      className: "Button Button--icon Button--small Button--danger",
      icon: "fas fa-times",
      onclick: () => this.removeProduct(id),
      title: this.t('remove_product')
    })))))), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: f.active,
      onchange: e => f.active = e.target.checked
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('active')))), m("div", {
      className: "MpCollections-formActions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      type: "submit",
      className: "Button Button--primary",
      loading: this.saving
    }, this.t('save')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      type: "button",
      className: "Button",
      onclick: () => this.editing = null
    }, this.t('cancel'))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/CollectionsView', CollectionsView);

/***/ },

/***/ "./src/admin/components/views/CouponsView.tsx"
/*!****************************************************!*\
  !*** ./src/admin/components/views/CouponsView.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CouponsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var _common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/components/ConfirmModal */ "./src/common/components/ConfirmModal.tsx");







class CouponsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "coupons", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "creating", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "showForm", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", {
      code: '',
      discount_type: 'percent',
      discount_value: 10,
      max_redemptions: 0,
      new_users_only: false,
      starts_at: '',
      expires_at: '',
      active: true
    });
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.coupons.' + k, vars);
  }
  oninit() {
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', '/marketplace/admin/coupons');
      this.coupons = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.coupons = [];
    }
    this.loading = false;
    m.redraw();
  }
  async create() {
    if (this.creating) return;
    if (!this.draft.code.trim()) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('invalid_code') || 'Código obrigatório');
      return;
    }
    this.creating = true;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('POST', '/marketplace/admin/coupons', this.draft);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('created') || 'Cupom criado');
      this.resetDraft();
      this.showForm = false;
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      const err = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'error';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('err_' + err) || this.t('error') || 'Erro');
    } finally {
      this.creating = false;
      m.redraw();
    }
  }
  resetDraft() {
    this.draft = {
      code: '',
      discount_type: 'percent',
      discount_value: 10,
      max_redemptions: 0,
      new_users_only: false,
      starts_at: '',
      expires_at: '',
      active: true
    };
  }
  async toggleActive(c) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('PATCH', "/marketplace/admin/coupons/".concat(c.id), {
        active: !c.active
      });
      c.active = !c.active;
      m.redraw();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('error') || 'Erro');
    }
  }
  remove(c) {
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_6__["default"], {
      title: this.t('confirm_delete_title') || 'Excluir cupom',
      message: this.t('confirm_delete') || "Excluir o cupom ".concat(c.code, "? Esta a\xE7\xE3o n\xE3o pode ser desfeita."),
      confirmLabel: this.t('confirm_delete_action') || 'Excluir',
      danger: true,
      onConfirm: async () => {
        try {
          await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('DELETE', "/marketplace/admin/coupons/".concat(c.id));
          this.coupons = this.coupons.filter(x => x.id !== c.id);
          m.redraw();
        } catch (_unused3) {
          flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
            type: 'error'
          }, this.t('error') || 'Erro');
        }
      }
    });
  }
  formatValue(c) {
    var _app$data$settings;
    if (c.discount_type === 'percent') return "".concat(c.discount_value, "%");
    const symbol = ((_app$data$settings = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().data).settings) == null ? void 0 : _app$data$settings['marketplace.currency_symbol']) || 'R$';
    return "".concat(symbol, " ").concat(Number(c.discount_value).toFixed(2));
  }
  formatDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  // Preview do que o cliente vai ver: texto explicando o desconto.
  previewText() {
    var _app$data$settings2;
    const v = this.draft.discount_value;
    if (this.draft.discount_type === 'percent') {
      return this.t('preview_percent', {
        value: v
      }) || "".concat(v, "% de desconto no subtotal");
    }
    const symbol = ((_app$data$settings2 = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().data).settings) == null ? void 0 : _app$data$settings2['marketplace.currency_symbol']) || 'R$';
    return this.t('preview_fixed', {
      value: "".concat(symbol, " ").concat(v.toFixed(2))
    }) || "".concat(symbol, " ").concat(v.toFixed(2), " de desconto no subtotal");
  }
  view() {
    return m("div", {
      className: "MarketplaceAdmin-coupons"
    }, m("div", {
      className: "MarketplaceAdmin-pageHead"
    }, m("div", null, m("h2", null, this.t('title') || 'Cupons de desconto'), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('help') || 'Cupons sincronizam com o Stripe automaticamente - funcionam em pedidos one-time E em assinaturas (zera só a primeira fatura quando duration=once).')), !this.showForm && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      onclick: () => {
        this.showForm = true;
        this.resetDraft();
      }
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('new') || 'Novo cupom')), this.showForm && this.renderForm(), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_4__["default"], {
      variant: "table",
      rows: 5
    }) : this.coupons.length === 0 ? this.renderEmpty() : this.renderTable());
  }
  renderForm() {
    var _app$data$settings3;
    return m("div", {
      className: "MpAdminForm"
    }, m("div", {
      className: "MpAdminForm-head"
    }, m("h3", null, m("i", {
      className: "fas fa-ticket-alt"
    }), " ", this.t('new_title') || 'Novo cupom'), m("button", {
      type: "button",
      className: "MpAdminForm-close",
      onclick: () => {
        this.showForm = false;
      },
      title: this.t('close') || 'Fechar'
    }, m("i", {
      className: "fas fa-times"
    }))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "1"), this.t('section_identity') || 'Identificação'), m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('field_code') || 'Código do cupom'), m("input", {
      className: "FormControl",
      placeholder: this.t('placeholder_code') || 'ex.: BEMVINDO10, BLACKFRIDAY',
      value: this.draft.code,
      maxLength: "60",
      oninput: e => {
        this.draft.code = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      }
    }), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('hint_code') || 'Apenas letras maiúsculas, números, hífen e underline. 3-60 caracteres. É o que o cliente vai digitar no checkout.'))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "2"), this.t('section_discount') || 'Desconto'), m("div", {
      className: "MpAdminForm-row MpAdminForm-row--2col"
    }, m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('field_type') || 'Tipo'), m("select", {
      className: "FormControl",
      value: this.draft.discount_type,
      onchange: e => {
        this.draft.discount_type = e.target.value;
      }
    }, m("option", {
      value: "percent"
    }, this.t('type_percent') || 'Percentual (%)'), m("option", {
      value: "fixed"
    }, this.t('type_fixed') || 'Valor fixo')), m("small", {
      className: "MpAdminForm-hint"
    }, this.draft.discount_type === 'percent' ? this.t('hint_percent') || 'Aplica X% de desconto sobre o subtotal.' : this.t('hint_fixed') || 'Subtrai um valor fixo do subtotal (na moeda da loja).')), m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.draft.discount_type === 'percent' ? this.t('field_percent') || 'Percentual' : this.t('field_amount') || 'Valor'), m("div", {
      className: "MpAdminForm-inputUnit"
    }, m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      step: this.draft.discount_type === 'percent' ? '1' : '0.01',
      max: this.draft.discount_type === 'percent' ? '100' : undefined,
      placeholder: this.draft.discount_type === 'percent' ? '10' : '50.00',
      value: this.draft.discount_value,
      oninput: e => {
        this.draft.discount_value = Number(e.target.value);
      }
    }), m("span", null, this.draft.discount_type === 'percent' ? '%' : ((_app$data$settings3 = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().data).settings) == null ? void 0 : _app$data$settings3['marketplace.currency_symbol']) || 'R$')))), m("div", {
      className: "MpAdminForm-preview"
    }, m("i", {
      className: "fas fa-eye"
    }), m("strong", null, this.t('preview') || 'Preview', ":"), m("span", null, this.previewText()))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "3"), this.t('section_rules') || 'Regras de uso'), m("div", {
      className: "MpAdminForm-row MpAdminForm-row--2col"
    }, m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('field_max') || 'Limite total de usos'), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      placeholder: "0",
      value: this.draft.max_redemptions,
      oninput: e => {
        this.draft.max_redemptions = Number(e.target.value);
      }
    }), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('hint_max') || '0 = ilimitado. Se definido, o cupom é desativado automaticamente após esse número de usos.')), m("div", {
      className: "MpAdminForm-field MpAdminForm-field--check"
    }, m("label", {
      className: "MpAdminForm-checkLabel"
    }, m("input", {
      type: "checkbox",
      checked: this.draft.new_users_only,
      onchange: e => {
        this.draft.new_users_only = e.target.checked;
      }
    }), m("strong", null, this.t('field_new_users') || 'Apenas novos usuários')), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('hint_new_users') || 'Restringe o cupom a clientes que ainda não fizeram nenhum pedido pago. Convidados não podem usar.')))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "4"), this.t('section_window') || 'Janela de validade', m("small", {
      className: "MpAdminForm-legendHint"
    }, this.t('section_window_optional') || '(opcional)')), m("div", {
      className: "MpAdminForm-row MpAdminForm-row--2col"
    }, m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('field_starts') || 'Início'), m("input", {
      className: "FormControl",
      type: "datetime-local",
      value: this.draft.starts_at,
      oninput: e => {
        this.draft.starts_at = e.target.value;
      }
    }), m("small", {
      className: "MpAdminForm-hint"
    }, this.t('hint_starts') || 'Vazio = vale desde já.')), m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('field_expires') || 'Expiração'), m("input", {
      className: "FormControl",
      type: "datetime-local",
      value: this.draft.expires_at,
      oninput: e => {
        this.draft.expires_at = e.target.value;
      }
    }), m("small", {
      className: "MpAdminForm-hint"
    }, this.t('hint_expires') || 'Vazio = sem prazo de expiração.')))), m("div", {
      className: "MpAdminForm-foot"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button",
      onclick: () => {
        this.showForm = false;
      },
      disabled: this.creating
    }, this.t('cancel') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      loading: this.creating,
      onclick: () => this.create()
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('create') || 'Criar cupom')));
  }
  renderTable() {
    return m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_code') || 'Código'), m("th", null, this.t('col_value') || 'Desconto'), m("th", null, this.t('col_usage') || 'Usos'), m("th", null, this.t('col_rules') || 'Regras'), m("th", null, this.t('col_window') || 'Validade'), m("th", null, this.t('col_stripe') || 'Stripe'), m("th", null, this.t('col_active') || 'Ativo'), m("th", null))), m("tbody", null, this.coupons.map(c => m("tr", {
      key: c.id
    }, m("td", null, m("code", {
      className: "MpAdmin-code"
    }, c.code)), m("td", null, m("strong", null, this.formatValue(c))), m("td", null, c.times_redeemed, c.max_redemptions > 0 ? " / ".concat(c.max_redemptions) : ''), m("td", null, c.new_users_only && m("span", {
      className: "MarketplaceAdmin-chip"
    }, m("i", {
      className: "fas fa-user-plus"
    }), " ", this.t('chip_new') || 'Novos usuários')), m("td", null, this.formatDate(c.starts_at), " \u2192 ", this.formatDate(c.expires_at)), m("td", null, c.stripe_coupon_id ? m("span", {
      className: "MarketplaceAdmin-chip MarketplaceAdmin-chip--ok"
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('chip_synced')) : m("span", {
      className: "MarketplaceAdmin-chip MarketplaceAdmin-chip--warn"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), " \u2014")), m("td", null, m("label", {
      className: "MarketplaceAdmin-switch"
    }, m("input", {
      type: "checkbox",
      checked: c.active,
      onchange: () => this.toggleActive(c)
    }), m("span", null))), m("td", null, m("button", {
      type: "button",
      className: "Button Button--link",
      title: this.t('delete'),
      onclick: () => this.remove(c)
    }, m("i", {
      className: "fas fa-trash"
    })))))));
  }
  renderEmpty() {
    return m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_5__["default"], {
      icon: "fa-ticket-alt",
      title: this.t('empty_title') || 'Nenhum cupom ainda',
      description: this.t('empty_hint') || 'Crie seu primeiro cupom para oferecer descontos no checkout. Os cupons são sincronizados com o Stripe automaticamente.',
      cta: {
        label: this.t('create_first') || 'Criar primeiro cupom',
        icon: 'fa-plus',
        onclick: () => {
          this.showForm = true;
          this.resetDraft();
        }
      }
    });
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/CouponsView', CouponsView);

/***/ },

/***/ "./src/admin/components/views/CoursesView.tsx"
/*!****************************************************!*\
  !*** ./src/admin/components/views/CoursesView.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CoursesView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _CourseFormModal__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../CourseFormModal */ "./src/admin/components/CourseFormModal.tsx");






/**
 * Admin de cursos: lista todos os cursos e abre o CourseFormModal para editar
 * metadados e aulas (embed ou vídeo self-hosted). A venda é configurada
 * ligando um produto ao curso, dentro do modal.
 */
class CoursesView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "courses", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draftTitle", '');
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.courses.' + k, vars);
  }
  async load() {
    this.loading = true;
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/courses');
      this.courses = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      console.warn('[marketplace admin] courses load failed:', e);
      this.courses = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  openCourse(id) {
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_CourseFormModal__WEBPACK_IMPORTED_MODULE_5__["default"], {
      courseId: id,
      onSaved: () => this.load()
    });
  }
  async createCourse() {
    const title = this.draftTitle.trim();
    if (!title) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('title_required'));
      return;
    }
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/courses', {
        title
      });
      this.draftTitle = '';
      await this.load();
      if (r != null && (_r$data2 = r.data) != null && _r$data2.id) this.openCourse(r.data.id);
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    }
  }
  async deleteCourse(id) {
    if (!confirm(this.t('confirm_delete_course'))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/admin/courses/".concat(id));
      this.load();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('delete_failed'));
    }
  }
  view() {
    return m('[', null, m("h2", null, this.t('title')), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('intro')), m("div", {
      className: "MarketplaceAdmin-newCategory"
    }, m("input", {
      className: "FormControl",
      placeholder: this.t('new_course_title'),
      value: this.draftTitle,
      oninput: e => this.draftTitle = e.target.value
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      disabled: !this.draftTitle.trim(),
      onclick: () => this.createCourse()
    }, this.t('create'))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    }) : this.courses.length === 0 ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, this.t('empty')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, this.t('col_title')), m("th", null, this.t('col_lessons')), m("th", null, this.t('col_products')), m("th", null, this.t('col_active')), m("th", null))), m("tbody", null, this.courses.map(c => m("tr", {
      key: c.id
    }, m("td", null, c.id), m("td", null, c.title), m("td", null, c.lesson_count), m("td", null, c.product_count), m("td", null, c.active ? m("i", {
      className: "fas fa-check"
    }) : m("i", {
      className: "fas fa-times"
    })), m("td", null, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon",
      icon: "fas fa-edit",
      onclick: () => this.openCourse(c.id)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon",
      icon: "fas fa-trash",
      onclick: () => this.deleteCourse(c.id)
    })))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/CoursesView', CoursesView);

/***/ },

/***/ "./src/admin/components/views/CustomersView.tsx"
/*!******************************************************!*\
  !*** ./src/admin/components/views/CustomersView.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ CustomersView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");






class CustomersView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "rows", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    // Modal state — qual cliente está aberto e suas notificações
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notifModalUserId", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notifModalUserLabel", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notifications", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notifLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notifExpandedId", null);
  }
  oninit() {
    (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/customers').then(r => {
      var _r$data;
      this.rows = (_r$data = r.data) != null ? _r$data : [];
      this.loading = false;
      m.redraw();
    });
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.customers.' + k, vars);
  }
  async openNotifications(userId, label) {
    this.notifModalUserId = userId;
    this.notifModalUserLabel = label;
    this.notifications = [];
    this.notifLoading = true;
    this.notifExpandedId = null;
    m.redraw();
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', "/marketplace/admin/customers/".concat(userId, "/notifications"));
      this.notifications = (_r$data2 = r.data) != null ? _r$data2 : [];
    } catch (_unused) {
      this.notifications = [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('notif_load_error') || 'Não foi possível carregar o histórico');
    }
    this.notifLoading = false;
    m.redraw();
  }
  closeNotifications() {
    this.notifModalUserId = null;
    this.notifications = [];
    this.notifExpandedId = null;
  }
  formatDateTime(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo'
    });
  }
  typeLabel(type) {
    var _l$type;
    const l = {
      renewal_reminder: this.t('notif_type_renewal_reminder') || 'Lembrete de renovação',
      subscription_expired: this.t('notif_type_subscription_expired') || 'Assinatura expirada',
      welcome: this.t('notif_type_welcome') || 'Boas-vindas',
      manual: this.t('notif_type_manual') || 'Manual'
    };
    return (_l$type = l[type]) != null ? _l$type : type;
  }
  typeIcon(type) {
    var _renewal_reminder$sub;
    return (_renewal_reminder$sub = {
      renewal_reminder: 'fas fa-bell',
      subscription_expired: 'fas fa-times-circle',
      welcome: 'fas fa-hand-sparkles'
    }[type]) != null ? _renewal_reminder$sub : 'fas fa-envelope';
  }
  view() {
    return m('[', null, m("h2", null, this.t('title')), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.rows.length === 0 ? m("p", null, m("em", null, "\u2014")) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('name')), m("th", null, this.t('email')), m("th", null, this.t('orders')), m("th", null, this.t('total_spent')), m("th", null, this.t('last')), m("th", null))), m("tbody", null, this.rows.map(r => {
      var _r$user_id;
      return m("tr", {
        key: (_r$user_id = r.user_id) != null ? _r$user_id : r.email
      }, m("td", null, r.name), m("td", null, r.email), m("td", null, r.orders_count), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_5__.formatMoney)(r.total_spent)), m("td", null, r.last_order_at ? new Date(r.last_order_at).toLocaleDateString() : '-'), m("td", {
        className: "MarketplaceAdmin-rowActions"
      }, r.user_id ? m("button", {
        type: "button",
        className: "Button Button--link",
        title: this.t('view_notifications') || 'Histórico de notificações',
        onclick: () => this.openNotifications(r.user_id, r.name + (r.email ? " (".concat(r.email, ")") : ''))
      }, m("i", {
        className: "fas fa-envelope"
      }), " ", this.t('notifications') || 'Notificações') : m("span", {
        className: "MarketplaceAdmin-helpText"
      }, "\u2014")));
    }))), this.notifModalUserId !== null && this.renderNotificationsModal());
  }
  renderNotificationsModal() {
    return m("div", {
      className: "MpAdmin-modal",
      onclick: e => {
        if (e.target === e.currentTarget) this.closeNotifications();
      }
    }, m("div", {
      className: "MpAdmin-modalCard"
    }, m("div", {
      className: "MpAdmin-modalHead"
    }, m("div", null, m("h3", null, m("i", {
      className: "fas fa-envelope"
    }), " ", this.t('notif_title') || 'Histórico de notificações'), m("small", null, this.notifModalUserLabel)), m("button", {
      type: "button",
      className: "MpAdminForm-close",
      onclick: () => this.closeNotifications()
    }, m("i", {
      className: "fas fa-times"
    }))), m("div", {
      className: "MpAdmin-modalBody"
    }, this.notifLoading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "list",
      rows: 4
    }) : this.notifications.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fa-inbox",
      title: this.t('notif_empty_title') || 'Nenhuma notificação enviada',
      description: this.t('notif_empty_hint') || 'Quando o sistema enviar e-mails para este cliente (lembretes, boas-vindas, etc.) eles vão aparecer aqui.'
    }) : m("ul", {
      className: "MpAdmin-notifList"
    }, this.notifications.map(n => {
      const expanded = this.notifExpandedId === n.id;
      return m("li", {
        key: n.id,
        className: 'MpAdmin-notifItem' + (n.status === 'failed' ? ' is-failed' : '') + (expanded ? ' is-expanded' : '')
      }, m("button", {
        type: "button",
        className: "MpAdmin-notifItem-head",
        onclick: () => {
          this.notifExpandedId = expanded ? null : n.id;
          m.redraw();
        }
      }, m("i", {
        className: 'MpAdmin-notifItem-icon ' + this.typeIcon(n.type)
      }), m("div", {
        className: "MpAdmin-notifItem-body"
      }, m("div", {
        className: "MpAdmin-notifItem-row1"
      }, m("span", {
        className: "MpAdmin-notifItem-type"
      }, this.typeLabel(n.type)), n.status === 'failed' && m("span", {
        className: "MarketplaceAdmin-chip MarketplaceAdmin-chip--warn"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), " ", this.t('notif_failed') || 'Falhou'), n.status === 'sent' && m("span", {
        className: "MarketplaceAdmin-chip MarketplaceAdmin-chip--ok"
      }, m("i", {
        className: "fas fa-check"
      }), " ", this.t('notif_sent') || 'Enviado')), m("div", {
        className: "MpAdmin-notifItem-subject"
      }, n.subject), m("div", {
        className: "MpAdmin-notifItem-meta"
      }, m("small", null, this.formatDateTime(n.created_at)), m("small", null, "\xB7"), m("small", null, n.email))), m("i", {
        className: 'fas fa-chevron-' + (expanded ? 'up' : 'down') + ' MpAdmin-notifItem-chevron'
      })), expanded && m("div", {
        className: "MpAdmin-notifItem-details"
      }, n.error && m("div", {
        className: "MpAdmin-notifItem-error"
      }, m("strong", null, this.t('notif_error_label') || 'Erro', ":"), " ", n.error), n.body && m("pre", {
        className: "MpAdmin-notifItem-bodyPre"
      }, n.body)));
    })))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/CustomersView', CustomersView);

/***/ },

/***/ "./src/admin/components/views/DashboardView.tsx"
/*!******************************************************!*\
  !*** ./src/admin/components/views/DashboardView.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ DashboardView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");






class DashboardView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "stats", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "activity", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
  }
  oninit() {
    this.loadAll();
  }
  async loadAll() {
    try {
      var _a$data;
      const _await$Promise$all = await Promise.all([(0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/stats'), (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/activity')]),
        _await$Promise$all2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_await$Promise$all, 2),
        s = _await$Promise$all2[0],
        a = _await$Promise$all2[1];
      this.stats = s.data;
      this.activity = (_a$data = a.data) != null ? _a$data : [];
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, 'Failed to load dashboard');
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /** Navega para uma aba do painel (mesma base de rota do AdminNav). */
  go(tab) {
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().route('extension', {
      id: 'ramon-marketplace'
    });
    m.route.set(tab === 'dashboard' ? base : base + '?tab=' + tab);
  }
  quick(icon, tab, key) {
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const href = tab === 'dashboard' ? base : base + '?tab=' + tab;
    return m("a", {
      className: "MpQuick-card",
      href: href,
      onclick: e => {
        e.preventDefault();
        this.go(tab);
      }
    }, m("i", {
      className: 'fas ' + icon
    }), m("span", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.nav.' + key)));
  }
  view() {
    var _app$data$settings;
    if (this.loading || !this.stats) return m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    });
    const s = this.stats;
    const sellersEnabled = ((_app$data$settings = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().data).settings) == null ? void 0 : _app$data$settings['marketplace.sellers_enabled']) === '1';
    return m('[', null, m("div", {
      className: "MpDash-head"
    }, m("h2", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.title')), m("p", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.subtitle'))), m("div", {
      className: "MarketplaceStats"
    }, this.stat('fa-dollar-sign', 'revenue', (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_5__.formatMoney)(s.totals.revenue)), this.stat('fa-shopping-bag', 'orders', String(s.totals.orders)), this.stat('fa-clock', 'pending', String(s.totals.pending)), this.stat('fa-box', 'products', String(s.totals.products)), this.stat('fa-users', 'customers', String(s.totals.customers))), m("p", {
      className: "MpDash-label"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.quick_actions')), m("div", {
      className: "MpQuick"
    }, this.quick('fa-box', 'products', 'products'), this.quick('fa-shopping-bag', 'orders', 'orders'), this.quick('fa-layer-group', 'plans', 'plans'), this.quick('fa-ticket-alt', 'coupons', 'coupons'), sellersEnabled ? this.quick('fa-store', 'sellers', 'sellers') : null, this.quick('fa-cog', 'settings', 'settings')), m("div", {
      className: "MarketplaceDash-row"
    }, m("section", {
      className: "MarketplaceDash-panel"
    }, m("h3", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.top_products')), m("ul", {
      className: "MarketplaceDash-topProducts"
    }, (s.top_products || []).length === 0 ? m("li", null, m("em", null, "\u2014")) : (s.top_products || []).map(p => m("li", {
      key: p.product_id
    }, m("span", null, p.product_name), m("strong", null, p.qty, " \xD7 (", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_5__.formatMoney)(p.revenue), ")"))))), m("section", {
      className: "MarketplaceDash-panel"
    }, m("h3", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.by_status')), m("ul", {
      className: "MarketplaceDash-status"
    }, Object.entries(s.by_status || {}).length === 0 ? m("li", null, m("em", null, "\u2014")) : Object.entries(s.by_status || {}).map(_ref => {
      let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 2),
        k = _ref2[0],
        v = _ref2[1];
      return m("li", {
        key: k
      }, m("span", {
        className: "MarketplaceBadge MarketplaceBadge--".concat(String(k).toLowerCase())
      }, k), m("strong", null, String(v)));
    })))), m("section", {
      className: "MarketplaceDash-panel"
    }, m("h3", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.recent_activity')), this.activity.length === 0 ? m("p", null, m("em", null, "\u2014")) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.orders.reference')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.orders.customer')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.orders.status')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.orders.total')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.orders.date')))), m("tbody", null, this.activity.map(o => m("tr", {
      key: o.id
    }, m("td", null, "#", o.id), m("td", null, o.reference), m("td", null, o.customer), m("td", null, m("span", {
      className: "MarketplaceBadge MarketplaceBadge--".concat(o.status.toLowerCase())
    }, o.status)), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_5__.formatMoney)(o.total)), m("td", null, new Date(o.created_at).toLocaleString())))))));
  }
  stat(icon, key, value) {
    return m("div", {
      className: "MarketplaceStats-card"
    }, m("i", {
      className: 'fas ' + icon
    }), m("div", null, m("div", {
      className: "MarketplaceStats-label"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.dashboard.stats.' + key)), m("div", {
      className: "MarketplaceStats-value"
    }, value)));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/DashboardView', DashboardView);

/***/ },

/***/ "./src/admin/components/views/GiftCardsView.tsx"
/*!******************************************************!*\
  !*** ./src/admin/components/views/GiftCardsView.tsx ***!
  \******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ GiftCardsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");





/**
 * Admin de gift cards: lista os cartoes, emite cortesias (ativo na hora, com
 * envio opcional de e-mail) e invalida (void) um cartao.
 */
class GiftCardsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "cards", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "issuing", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "showForm", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", {
      amount: '',
      recipient_email: '',
      recipient_name: '',
      message: '',
      send_email: false
    });
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.gift_cards.' + k, vars);
  }
  oninit() {
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', '/marketplace/admin/gift-cards');
      this.cards = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.cards = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async issue() {
    const amount = parseFloat(this.draft.amount || '0');
    if (!amount || amount <= 0 || this.issuing) return;
    this.issuing = true;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('POST', '/marketplace/admin/gift-cards', {
        amount,
        recipient_email: this.draft.recipient_email.trim() || null,
        recipient_name: this.draft.recipient_name.trim() || null,
        message: this.draft.message.trim() || null,
        send_email: this.draft.send_email
      });
      this.draft = {
        amount: '',
        recipient_email: '',
        recipient_name: '',
        message: '',
        send_email: false
      };
      this.showForm = false;
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'issue_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('errors.' + code));
    } finally {
      this.issuing = false;
      m.redraw();
    }
  }
  async void(c) {
    if (!confirm(this.t('confirm_void', {
      code: c.code
    }))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('DELETE', "/marketplace/admin/gift-cards/".concat(c.id));
      await this.load();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('errors.issue_failed'));
    }
  }
  money(v) {
    var _app$data$settings;
    const symbol = ((_app$data$settings = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().data).settings) == null ? void 0 : _app$data$settings['marketplace.currency_symbol']) || 'R$';
    return "".concat(symbol, " ").concat(Number(v).toFixed(2));
  }
  view() {
    return m("div", {
      className: "MarketplaceAdmin-giftcards"
    }, m("div", {
      className: "MarketplaceAdmin-pageHead"
    }, m("div", null, m("h3", null, this.t('title')), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('help'))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      onclick: () => this.showForm = !this.showForm
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('new'))), this.showForm && this.renderForm(), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_4__["default"], {
      variant: "table",
      rows: 5
    }) : this.cards.length === 0 ? this.renderEmpty() : this.renderTable());
  }
  renderForm() {
    const d = this.draft;
    return m("div", {
      className: "MpAdminForm"
    }, m("div", {
      className: "MpAdminForm-grid"
    }, m("label", null, this.t('field_amount'), m("input", {
      className: "FormControl",
      type: "number",
      min: "1",
      step: "0.01",
      value: d.amount,
      oninput: e => d.amount = e.target.value
    })), m("label", null, this.t('field_recipient_email'), m("input", {
      className: "FormControl",
      type: "email",
      value: d.recipient_email,
      oninput: e => d.recipient_email = e.target.value
    })), m("label", null, this.t('field_recipient_name'), m("input", {
      className: "FormControl",
      value: d.recipient_name,
      oninput: e => d.recipient_name = e.target.value
    }))), m("label", null, this.t('field_message'), m("textarea", {
      className: "FormControl",
      rows: 2,
      maxlength: 500,
      value: d.message,
      oninput: e => d.message = e.target.value
    })), m("label", {
      className: "MpAdminForm-check"
    }, m("input", {
      type: "checkbox",
      checked: d.send_email,
      onchange: e => d.send_email = e.target.checked
    }), " ", this.t('field_send_email')), m("div", {
      className: "MpAdminForm-actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      loading: this.issuing,
      onclick: () => this.issue()
    }, this.t('issue')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button",
      onclick: () => this.showForm = false
    }, this.t('cancel'))));
  }
  renderEmpty() {
    return m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('empty'));
  }
  renderTable() {
    return m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_code')), m("th", null, this.t('col_balance')), m("th", null, this.t('col_status')), m("th", null, this.t('col_recipient')), m("th", null))), m("tbody", null, this.cards.map(c => {
      var _c$recipient_email;
      return m("tr", {
        key: c.id
      }, m("td", null, m("code", null, c.code)), m("td", null, this.money(c.balance), " / ", this.money(c.initial_amount)), m("td", null, this.t('status_' + c.status)), m("td", null, (_c$recipient_email = c.recipient_email) != null ? _c$recipient_email : '-'), m("td", null, c.status !== 'void' && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
        className: "Button Button--icon",
        icon: "fas fa-ban",
        onclick: () => this.void(c),
        title: extractTextSafe(this.t('void'))
      })));
    })));
  }
}
function extractTextSafe(v) {
  return typeof v === 'string' ? v : String(v != null ? v : '');
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/GiftCardsView', GiftCardsView);

/***/ },

/***/ "./src/admin/components/views/LicensesView.tsx"
/*!*****************************************************!*\
  !*** ./src/admin/components/views/LicensesView.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ LicensesView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");






// Formata data no fuso America/Sao_Paulo (UTC-3)
const formatSp = iso => new Date(iso).toLocaleString('pt-BR', {
  timeZone: 'America/Sao_Paulo'
});
class LicensesView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "licenses", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "onlySuspicious", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "config", {
      max_domains: 3,
      suspicious_window: 24
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
    // Drilldown (Camada 5)
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "drilldownKey", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "drilldownLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "drilldownDomains", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "drilldownTelemetry", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "newDomainInput", '');
    // Criação manual
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "creating", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "createForm", {
      user_id: '',
      product_id: '',
      expires_at: '',
      note: ''
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "showCreate", false);
    // Verificação em tempo real
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "checking", false);
  }
  oninit() {
    this.load();
  }
  async load() {
    var _r$data, _r$config;
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.status) params.set('status', this.status);
    if (this.onlySuspicious) params.set('only_suspicious', '1');
    const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/licenses?' + params.toString());
    this.licenses = (_r$data = r.data) != null ? _r$data : [];
    this.config = (_r$config = r.config) != null ? _r$config : this.config;
    this.loading = false;
    m.redraw();
  }
  async openDrilldown(key) {
    this.drilldownKey = key;
    this.drilldownLoading = true;
    this.drilldownDomains = [];
    this.drilldownTelemetry = [];
    m.redraw();
    try {
      var _r$data$domains, _r$data2, _r$data$telemetry, _r$data3;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', "/marketplace/admin/licenses/by-key/".concat(encodeURIComponent(key)));
      this.drilldownDomains = (_r$data$domains = (_r$data2 = r.data) == null ? void 0 : _r$data2.domains) != null ? _r$data$domains : [];
      this.drilldownTelemetry = (_r$data$telemetry = (_r$data3 = r.data) == null ? void 0 : _r$data3.telemetry) != null ? _r$data$telemetry : [];
    } catch (_unused) {
      this.drilldownDomains = [];
      this.drilldownTelemetry = [];
    } finally {
      this.drilldownLoading = false;
      m.redraw();
    }
  }
  closeDrilldown() {
    this.drilldownKey = null;
    this.drilldownDomains = [];
    this.drilldownTelemetry = [];
    this.newDomainInput = '';
    m.redraw();
  }
  async addDomain() {
    if (!this.drilldownKey || !this.newDomainInput.trim()) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/admin/licenses/by-key/".concat(encodeURIComponent(this.drilldownKey), "/domains"), {
        domain: this.newDomainInput.trim()
      });
      this.newDomainInput = '';
      await this.openDrilldown(this.drilldownKey);
      this.load();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('domain_add_error') || 'Falha ao adicionar domínio');
    }
  }
  async toggleDomain(domain) {
    if (!this.drilldownKey) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/licenses/by-key/".concat(encodeURIComponent(this.drilldownKey), "/domains/").concat(domain.id), {
        blocked: !domain.blocked
      });
      domain.blocked = !domain.blocked;
      m.redraw();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('domain_toggle_error') || 'Falha ao atualizar');
    }
  }
  async removeDomain(domain) {
    if (!this.drilldownKey) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
      title: this.t('confirm_remove_domain_title') || 'Remover domínio',
      message: this.t('confirm_remove_domain', {
        domain: domain.domain
      }) || "Remover ".concat(domain.domain, "?"),
      confirmLabel: this.t('confirm_remove_action') || 'Remover',
      danger: true
    });
    if (!ok) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/admin/licenses/by-key/".concat(encodeURIComponent(this.drilldownKey), "/domains/").concat(domain.id));
      this.drilldownDomains = this.drilldownDomains.filter(d => d.id !== domain.id);
      this.load();
      m.redraw();
    } catch (_unused3) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('domain_remove_error') || 'Falha ao remover');
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.licenses.' + k, vars);
  }
  async toggle(lic) {
    const willRevoke = !lic.license_revoked_at;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
      title: willRevoke ? this.t('confirm_revoke_title') || 'Revogar licença' : this.t('confirm_reactivate_title') || 'Reativar licença',
      message: willRevoke ? this.t('confirm_revoke') : this.t('confirm_reactivate'),
      confirmLabel: willRevoke ? 'Revogar' : 'Reativar',
      danger: willRevoke
    });
    if (!ok) return;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/licenses/".concat(lic.scope, "/").concat(lic.id), {
        action: willRevoke ? 'revoke' : 'reactivate'
      });
      lic.license_revoked_at = r.data.revoked ? new Date().toISOString() : null;
      lic.active = !r.data.revoked && lic.display_status !== 'cancelled';
      lic.display_status = r.data.revoked ? 'revoked' : lic.scope === 'subscription' ? lic.stripe_status || 'active' : 'active';
      const pushed = r.data.pushed;
      const msgKey = willRevoke ? pushed === true ? 'revoked_pushed' : pushed === false ? 'revoked_no_push' : 'revoked' : 'reactivated';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t(msgKey));
    } catch (_unused4) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    }
    m.redraw();
  }
  async unlockDomain(lic) {
    if (!lic.license_domain) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
      title: this.t('confirm_unlock_title') || 'Desbloquear domínio',
      message: this.t('confirm_unlock_domain', {
        domain: lic.license_domain
      }),
      confirmLabel: this.t('confirm_unlock_action') || 'Desbloquear'
    });
    if (!ok) return;
    try {
      var _r$data$license_domai;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/licenses/".concat(lic.scope, "/").concat(lic.id), {
        action: 'unlock_domain'
      });
      lic.license_domain = (_r$data$license_domai = r.data.license_domain) != null ? _r$data$license_domai : null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('domain_unlocked'));
    } catch (_unused5) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    }
    m.redraw();
  }
  async checkNow() {
    if (this.checking) return;
    this.checking = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/licenses/check-now');
      const d = r.data;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: d.failed > 0 ? 'warning' : 'success'
      }, this.t('check_now_result', d));
      await this.load();
    } catch (_unused6) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('check_now_error'));
    } finally {
      this.checking = false;
      m.redraw();
    }
  }
  openCreate() {
    this.createForm = {
      user_id: '',
      product_id: '',
      expires_at: '',
      note: ''
    };
    this.showCreate = true;
    m.redraw();
  }
  closeCreate() {
    this.showCreate = false;
    m.redraw();
  }
  async submitCreate() {
    if (this.creating) return;
    const uid = parseInt(this.createForm.user_id, 10);
    const pid = parseInt(this.createForm.product_id, 10);
    if (!uid || !pid) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('create_missing_fields'));
      return;
    }
    this.creating = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/licenses', {
        user_id: uid,
        product_id: pid,
        expires_at: this.createForm.expires_at || null,
        note: this.createForm.note || null
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('created_with_key', {
        key: r.data.license_key
      }));
      this.showCreate = false;
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      const code = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'create_error';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code));
    } finally {
      this.creating = false;
      m.redraw();
    }
  }
  copy(text) {
    var _navigator$clipboard;
    (_navigator$clipboard = navigator.clipboard) == null || _navigator$clipboard.writeText(text);
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
      type: 'success'
    }, this.t('copied') || 'Copiado');
  }
  view() {
    return m('[', null, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, this.t('title')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m("button", {
      type: "button",
      className: "Button Button--primary",
      onclick: () => this.openCreate()
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('create_manual')), m("button", {
      type: "button",
      className: "Button",
      disabled: this.checking,
      onclick: () => this.checkNow()
    }, m("i", {
      className: this.checking ? 'fas fa-circle-notch fa-spin' : 'fas fa-sync-alt'
    }), " ", this.t('check_now')), m("label", {
      className: "MpLicSuspiciousToggle",
      title: this.t('only_suspicious_hint')
    }, m("input", {
      type: "checkbox",
      checked: this.onlySuspicious,
      onchange: e => {
        this.onlySuspicious = e.target.checked;
        this.load();
      }
    }), m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("span", null, this.t('only_suspicious') || 'Apenas suspeitas')), m("select", {
      className: "FormControl",
      value: this.status,
      onchange: e => {
        this.status = e.target.value;
        this.load();
      }
    }, m("option", {
      value: ""
    }, this.t('all_statuses')), m("option", {
      value: "active"
    }, this.t('st_active')), m("option", {
      value: "trialing"
    }, this.t('st_trialing')), m("option", {
      value: "past_due"
    }, this.t('st_past_due')), m("option", {
      value: "cancelled"
    }, this.t('st_cancelled')), m("option", {
      value: "revoked"
    }, this.t('st_revoked')), m("option", {
      value: "not_paid"
    }, this.t('st_not_paid'))), m("input", {
      className: "FormControl",
      placeholder: this.t('search'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    }))), this.showCreate && this.renderCreateModal(), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.licenses.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fa-key",
      title: this.t('empty'),
      description: this.t('empty_hint')
    }) : m("table", {
      className: "MarketplaceAdmin-table MarketplaceAdmin-licensesTable"
    }, m("thead", null, m("tr", null, m("th", null, this.t('user')), m("th", null, this.t('package')), m("th", null, this.t('license_key')), m("th", null, this.t('domain')), m("th", null, this.t('last_check')), m("th", null, this.t('status')), m("th", null))), m("tbody", null, this.licenses.map(l => {
      var _l$domains_count, _l$domains_count2;
      return m("tr", {
        key: l.scope + l.id,
        className: l.license_revoked_at ? 'is-revoked' : ''
      }, m("td", null, m("strong", null, l.username), m("br", null), m("small", {
        style: {
          color: 'var(--mp-muted)'
        }
      }, l.email)), m("td", null, m("code", {
        style: {
          fontSize: 11
        }
      }, l.package_name || '-'), m("br", null), m("small", {
        style: {
          color: 'var(--mp-muted)'
        }
      }, l.product_name, " \xB7 ", l.scope === 'subscription' ? this.t('sub') : this.t('one_time'), l.manual && m('[', null, ' ', "\xB7 ", m("em", null, this.t('manual'))))), m("td", null, m("code", {
        style: {
          fontSize: 10,
          cursor: 'pointer'
        },
        onclick: () => this.copy(l.license_key),
        title: this.t('click_to_copy')
      }, l.license_key.substring(0, 16), "\u2026")), m("td", null, m("button", {
        type: "button",
        className: "Button Button--text MpLicDomainCell",
        onclick: () => this.openDrilldown(l.license_key),
        title: this.t('open_drilldown') || 'Ver domínios + telemetria'
      }, m("i", {
        className: "fas fa-globe"
      }), m("span", {
        className: 'MpLicDomainCell-count' + (l.is_suspicious ? ' is-suspicious' : '') + (((_l$domains_count = l.domains_count) != null ? _l$domains_count : 0) >= this.config.max_domains ? ' is-full' : '')
      }, (_l$domains_count2 = l.domains_count) != null ? _l$domains_count2 : 0, "/", this.config.max_domains), l.is_suspicious && m("i", {
        className: "fas fa-exclamation-triangle",
        style: {
          color: '#ef4444',
          marginLeft: 4
        },
        title: this.t('suspicious_hint') || 'Vazamento detectado'
      }), !!l.domains_blocked && m("small", {
        style: {
          color: 'var(--mp-muted)',
          marginLeft: 6
        }
      }, "(", l.domains_blocked, " ", this.t('blocked') || 'bloqueado', ")"))), m("td", null, l.last_checked_at ? m("small", {
        title: formatSp(l.last_checked_at)
      }, this.relativeTime(l.last_checked_at)) : m("small", {
        style: {
          color: 'var(--mp-warning)'
        }
      }, this.t('never'))), m("td", null, m("span", {
        className: 'MarketplaceBadge MarketplaceBadge--' + this.statusClass(l)
      }, l.license_revoked_at ? this.t('st_revoked') : l.display_status ? this.t('st_' + l.display_status) || l.display_status : '-')), m("td", null, m("button", {
        type: "button",
        className: "Button Button--text",
        style: {
          color: l.license_revoked_at ? 'var(--mp-success)' : 'var(--mp-danger)'
        },
        onclick: () => this.toggle(l)
      }, l.license_revoked_at ? m('[', null, m("i", {
        className: "fas fa-check-circle"
      }), " ", this.t('reactivate')) : m('[', null, m("i", {
        className: "fas fa-ban"
      }), " ", this.t('revoke')))));
    }))), this.drilldownKey && this.renderDrilldown());
  }

  /** Painel modal lateral: detalhes de uma licença (domínios + telemetria). */
  renderDrilldown() {
    var _this$drilldownKey;
    return m("div", {
      className: "MpLicDrilldown",
      onclick: e => {
        if (e.target.classList.contains('MpLicDrilldown')) this.closeDrilldown();
      }
    }, m("div", {
      className: "MpLicDrilldown-panel"
    }, m("header", {
      className: "MpLicDrilldown-head"
    }, m("h3", null, m("i", {
      className: "fas fa-key"
    }), " ", this.t('drilldown_title') || 'Licença', " ", m("code", null, (_this$drilldownKey = this.drilldownKey) == null ? void 0 : _this$drilldownKey.substring(0, 12), "\u2026")), m("button", {
      type: "button",
      className: "Button Button--icon",
      onclick: () => this.closeDrilldown()
    }, m("i", {
      className: "fas fa-times"
    }))), this.drilldownLoading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : m('[', null, m("section", {
      className: "MpLicDrilldown-section"
    }, m("h4", null, m("i", {
      className: "fas fa-globe"
    }), " ", this.t('domains') || 'Domínios autorizados', ' ', m("small", null, "(", this.drilldownDomains.filter(d => !d.blocked).length, "/", this.config.max_domains, ")")), m("div", {
      className: "MpLicDrilldown-add"
    }, m("input", {
      type: "text",
      className: "FormControl",
      placeholder: this.t('domain_placeholder') || 'site.com',
      value: this.newDomainInput,
      oninput: e => {
        this.newDomainInput = e.target.value;
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.addDomain();
        }
      }
    }), m("button", {
      type: "button",
      className: "Button Button--primary",
      onclick: () => this.addDomain()
    }, m("i", {
      className: "fas fa-plus"
    }), " ", this.t('add_domain') || 'Adicionar')), this.drilldownDomains.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('no_domains') || 'Nenhum domínio registrado ainda.') : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('domain') || 'Domínio'), m("th", null, this.t('source') || 'Origem'), m("th", null, this.t('checks') || 'Checks'), m("th", null, this.t('last_seen') || 'Último visto'), m("th", null))), m("tbody", null, this.drilldownDomains.map(d => m("tr", {
      key: d.id,
      style: {
        opacity: d.blocked ? 0.5 : 1
      }
    }, m("td", null, m("strong", null, d.domain), d.blocked && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--disabled",
      style: {
        marginLeft: 6
      }
    }, this.t('domain_blocked'))), m("td", null, m("span", {
      className: 'MarketplaceBadge MarketplaceBadge--' + (d.source === 'admin' ? 'paid' : 'pending')
    }, d.source)), m("td", null, d.check_count), m("td", null, m("small", null, d.last_seen_at ? formatSp(d.last_seen_at) : '-')), m("td", {
      style: {
        whiteSpace: 'nowrap'
      }
    }, m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.toggleDomain(d)
    }, m("i", {
      className: d.blocked ? 'fas fa-unlock' : 'fas fa-ban'
    }), ' ', d.blocked ? this.t('unblock') || 'Desbloquear' : this.t('block') || 'Bloquear'), m("button", {
      type: "button",
      className: "Button Button--text",
      style: {
        color: 'var(--mp-danger)'
      },
      onclick: () => this.removeDomain(d)
    }, m("i", {
      className: "fas fa-trash"
    })))))))), m("section", {
      className: "MpLicDrilldown-section"
    }, m("h4", null, m("i", {
      className: "fas fa-stream"
    }), " ", this.t('telemetry') || 'Telemetria (48h)', " ", m("small", null, "(", this.drilldownTelemetry.length, ")")), this.drilldownTelemetry.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('no_telemetry') || 'Sem registros recentes.') : m("table", {
      className: "MarketplaceAdmin-table MpLicDrilldown-tele"
    }, m("thead", null, m("tr", null, m("th", null, this.t('when') || 'Quando'), m("th", null, this.t('domain') || 'Domínio'), m("th", null, this.t('ip') || 'IP'), m("th", null, this.t('versions') || 'Versões'), m("th", null, this.t('result') || 'Resultado'))), m("tbody", null, this.drilldownTelemetry.map(t => m("tr", {
      key: t.id
    }, m("td", null, m("small", null, t.recorded_at ? formatSp(t.recorded_at) : '-')), m("td", null, m("small", null, t.domain || '-')), m("td", null, m("small", null, t.ip || '-')), m("td", null, m("small", null, "php ".concat(t.php_version || '?', " / flarum ").concat(t.flarum_version || '?'))), m("td", null, m("span", {
      className: 'MarketplaceBadge MarketplaceBadge--' + (t.result === 'ok' ? 'paid' : 'pending')
    }, t.result || '-'))))))))));
  }
  renderCreateModal() {
    return m("div", {
      className: "MarketplaceAdmin-modalBackdrop",
      onclick: () => this.closeCreate()
    }, m("div", {
      className: "MarketplaceAdmin-modal",
      onclick: e => e.stopPropagation()
    }, m("header", null, m("h3", null, this.t('create_manual_title')), m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.closeCreate()
    }, m("i", {
      className: "fas fa-times"
    }))), m("p", {
      className: "helpText"
    }, this.t('create_manual_hint')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('f_user_id')), m("input", {
      type: "number",
      className: "FormControl",
      placeholder: "ex: 23",
      value: this.createForm.user_id,
      oninput: e => this.createForm.user_id = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('f_product_id')), m("input", {
      type: "number",
      className: "FormControl",
      placeholder: "ex: 4",
      value: this.createForm.product_id,
      oninput: e => this.createForm.product_id = e.target.value
    })), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('f_expires_at')), m("input", {
      type: "datetime-local",
      className: "FormControl",
      value: this.createForm.expires_at,
      oninput: e => this.createForm.expires_at = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('f_expires_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('f_note')), m("input", {
      type: "text",
      className: "FormControl",
      placeholder: this.t('f_note_placeholder'),
      value: this.createForm.note,
      oninput: e => this.createForm.note = e.target.value
    })), m("footer", null, m("button", {
      type: "button",
      className: "Button",
      onclick: () => this.closeCreate()
    }, this.t('cancel')), m("button", {
      type: "button",
      className: "Button Button--primary",
      disabled: this.creating,
      onclick: () => this.submitCreate()
    }, this.creating ? m("i", {
      className: "fas fa-circle-notch fa-spin"
    }) : m("i", {
      className: "fas fa-check"
    }), " ", this.t('create')))));
  }
  statusClass(l) {
    if (l.license_revoked_at) return 'cancelled';
    switch (l.display_status) {
      case 'active':
      case 'trialing':
      case 'paid':
        return 'paid';
      case 'past_due':
      case 'not_paid':
      case 'incomplete':
        return 'pending';
      default:
        return 'cancelled';
    }
  }
  relativeTime(iso) {
    const t = new Date(iso).getTime();
    const diff = Date.now() - t;
    if (diff < 60000) return this.t('just_now');
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins + 'm';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h';
    const days = Math.floor(hrs / 24);
    return days + 'd';
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/LicensesView', LicensesView);

/***/ },

/***/ "./src/admin/components/views/ManualActivationsView.tsx"
/*!**************************************************************!*\
  !*** ./src/admin/components/views/ManualActivationsView.tsx ***!
  \**************************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ManualActivationsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");





class ManualActivationsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "rows", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "counts", {
      pending: 0,
      activated: 0
    });
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", 'pending');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
  }
  oninit() {
    this.load();
  }
  async load() {
    this.loading = true;
    m.redraw();
    const p = new URLSearchParams();
    p.set('status', this.status);
    if (this.search) p.set('search', this.search);
    try {
      var _r$data, _r$counts;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', '/marketplace/admin/manual-activations?' + p.toString());
      this.rows = (_r$data = r.data) != null ? _r$data : [];
      this.counts = (_r$counts = r.counts) != null ? _r$counts : {
        pending: 0,
        activated: 0
      };
    } catch (_unused) {
      this.rows = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.' + k, vars);
  }
  formatAge(hours) {
    if (hours == null) return '-';
    if (hours < 1) return this.t('manual_activations.age_now') || 'agora';
    if (hours < 24) return "".concat(hours, "h");
    const days = Math.floor(hours / 24);
    return "".concat(days, "d");
  }
  ageClass(hours) {
    if (hours == null) return '';
    if (hours >= 48) return 'is-stale';
    if (hours >= 24) return 'is-warn';
    return '';
  }
  view() {
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const baseAbs = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/admin' + base;
    return m("div", {
      className: "MpManualAct"
    }, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, m("i", {
      className: "fas fa-bolt",
      style: {
        color: 'var(--primary-color)',
        marginRight: 8
      }
    }), this.t('manual_activations.title') || 'Ativações manuais'), m("p", {
      className: "helpText",
      style: {
        margin: 0
      }
    }, this.t('manual_activations.subtitle') || 'Pedidos pagos com serviços que aguardam ativação manual.')), m("div", {
      className: "MpManualAct-tabs"
    }, m("button", {
      type: "button",
      className: "MpManualAct-tab ".concat(this.status === 'pending' ? 'is-active' : ''),
      onclick: () => {
        if (this.status !== 'pending') {
          this.status = 'pending';
          this.load();
        }
      }
    }, m("i", {
      className: "fas fa-clock"
    }), m("span", null, this.t('manual_activations.tab_pending') || 'Pendentes'), this.counts.pending > 0 && m("span", {
      className: "MpManualAct-badge"
    }, this.counts.pending)), m("button", {
      type: "button",
      className: "MpManualAct-tab ".concat(this.status === 'activated' ? 'is-active' : ''),
      onclick: () => {
        if (this.status !== 'activated') {
          this.status = 'activated';
          this.load();
        }
      }
    }, m("i", {
      className: "fas fa-check-circle"
    }), m("span", null, this.t('manual_activations.tab_activated') || 'Ativados'), this.counts.activated > 0 && m("span", {
      className: "MpManualAct-badge MpManualAct-badge--muted"
    }, this.counts.activated)), m("button", {
      type: "button",
      className: "MpManualAct-tab ".concat(this.status === 'all' ? 'is-active' : ''),
      onclick: () => {
        if (this.status !== 'all') {
          this.status = 'all';
          this.load();
        }
      }
    }, m("i", {
      className: "fas fa-list"
    }), m("span", null, this.t('manual_activations.tab_all') || 'Todos')), m("input", {
      className: "FormControl MpManualAct-search",
      placeholder: this.t('manual_activations.search') || 'Buscar por referência, cliente ou e-mail...',
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    })), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.rows.length === 0 ? m("div", {
      className: "MpManualAct-empty"
    }, m("i", {
      className: "fas fa-bolt"
    }), m("p", null, this.status === 'pending' ? this.t('manual_activations.empty_pending') || 'Nenhuma ativação pendente. Tudo em dia! 🎉' : this.t('manual_activations.empty_generic') || 'Nenhum pedido encontrado nesta categoria.')) : m("table", {
      className: "MarketplaceAdmin-table MpManualAct-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, this.t('manual_activations.col_reference') || 'Referência'), m("th", null, this.t('manual_activations.col_customer') || 'Cliente'), m("th", null, this.t('manual_activations.col_total') || 'Total'), m("th", null, this.t('manual_activations.col_age') || 'Aguardando há'), m("th", null, this.t('manual_activations.col_status') || 'Status'), m("th", null))), m("tbody", null, this.rows.map(r => {
      const a = r.activation;
      const isActivated = (a == null ? void 0 : a.status) === 'activated';
      return m("tr", {
        key: r.id
      }, m("td", null, r.id), m("td", null, m("strong", null, r.reference)), m("td", null, m("div", null, r.customer || '-'), r.email && m("small", {
        style: {
          color: 'var(--mp-muted)'
        }
      }, r.email)), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(r.total)), m("td", null, isActivated ? m("span", {
        style: {
          color: 'var(--mp-muted)'
        }
      }, "\u2014") : m("span", {
        className: "MpManualAct-age ".concat(this.ageClass(a == null ? void 0 : a.age_hours))
      }, m("i", {
        className: "far fa-clock"
      }), " ", this.formatAge(a == null ? void 0 : a.age_hours))), m("td", null, m("span", {
        className: "MpManualAct-status MpManualAct-status--".concat(isActivated ? 'activated' : 'pending')
      }, m("span", {
        className: "MpManualAct-status-dot"
      }), isActivated ? this.t('manual_activations.status_activated') || 'Ativado' : this.t('manual_activations.status_pending') || 'Aguardando')), m("td", null, m("a", {
        className: "Button Button--primary Button--small",
        href: baseAbs + '?tab=orders&order=' + r.id,
        onclick: e => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          m.route.set(base + '?tab=orders&order=' + r.id);
        }
      }, m("i", {
        className: "fas fa-bolt"
      }), ' ', isActivated ? this.t('manual_activations.action_view') || 'Ver' : this.t('manual_activations.action_activate') || 'Ativar')));
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/ManualActivationsView', ManualActivationsView);

/***/ },

/***/ "./src/admin/components/views/OrderDetailView.tsx"
/*!********************************************************!*\
  !*** ./src/admin/components/views/OrderDetailView.tsx ***!
  \********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ OrderDetailView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");

function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }







class OrderDetailView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "order", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loadError", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    // Activation panel state
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actData", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actLoading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actSaving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actNotes", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actMarkActivated", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actValueMap", {});
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "actCancelling", false);
  }
  oninit(vnode) {
    this.load(vnode.attrs.orderId);
  }
  async load(id) {
    var _this$order;
    this.loading = true;
    this.loadError = null;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/orders/".concat(id));
      this.order = r.data;
    } catch (e) {
      var _e$response;
      this.order = null;
      this.loadError = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
    if ((_this$order = this.order) != null && _this$order.has_manual_activation) {
      this.loadActivation(id);
    }
  }
  async loadActivation(orderId) {
    this.actLoading = true;
    try {
      var _this$actData$activat, _this$actData, _this$actData2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/order-activation?order_id=".concat(orderId));
      this.actData = r.data;
      this.actNotes = (_this$actData$activat = (_this$actData = this.actData) == null || (_this$actData = _this$actData.activation) == null ? void 0 : _this$actData.admin_notes) != null ? _this$actData$activat : '';
      this.actMarkActivated = ((_this$actData2 = this.actData) == null || (_this$actData2 = _this$actData2.activation) == null ? void 0 : _this$actData2.status) === 'activated';
      this.actValueMap = {};
      for (const v of (_this$actData$activat2 = (_this$actData3 = this.actData) == null || (_this$actData3 = _this$actData3.activation) == null ? void 0 : _this$actData3.values) != null ? _this$actData$activat2 : []) {
        var _this$actData$activat2, _this$actData3;
        if (v.field_id != null) this.actValueMap[v.field_id] = v.value;
      }
    } catch (e) {
      // Carregar campos de ativação é best-effort: se falhar, a aba de
      // ativação fica vazia mas o pedido em si segue acessível. Loga pra
      // admin saber se o endpoint quebrou.
      console.warn('[marketplace admin] activation load failed:', e);
    } finally {
      this.actLoading = false;
      m.redraw();
    }
  }
  async saveActivation() {
    if (!this.order || this.actSaving) return;
    this.actSaving = true;
    try {
      var _this$actData$fields, _this$actData4, _updated$admin_notes;
      const fields = (_this$actData$fields = (_this$actData4 = this.actData) == null ? void 0 : _this$actData4.fields) != null ? _this$actData$fields : [];
      const values = fields.map((f, i) => {
        var _this$actValueMap$f$i;
        return {
          field_id: f.id,
          label: f.label,
          value: (_this$actValueMap$f$i = this.actValueMap[f.id]) != null ? _this$actValueMap$f$i : '',
          sort_order: i
        };
      });
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/order-activation?order_id=".concat(this.order.id), {
        admin_notes: this.actNotes,
        mark_activated: !!this.actMarkActivated,
        values
      });
      const updated = r.data;
      this.actData.activation = updated;
      this.actNotes = (_updated$admin_notes = updated.admin_notes) != null ? _updated$admin_notes : '';
      this.actMarkActivated = updated.status === 'activated';
      if (this.order.status !== updated.order_status) {
        this.order.status = updated.order_status;
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('orders.activation_saved'));
    } catch (_unused) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('orders.activation_error'));
    } finally {
      this.actSaving = false;
      m.redraw();
    }
  }
  async save() {
    this.saving = true;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/orders/".concat(this.order.id), {
        status: this.order.status,
        payment_status: this.order.payment_status
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.saved'));
    } catch (e) {
      var _e$response2;
      // Antes era try/finally sem catch — alerta de "saved" aparecia mesmo
      // em falha. Agora informa explicitamente o erro.
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'save_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('orders.save_error_' + code, {
        fallback: this.t('orders.save_error') || 'Falha ao salvar.'
      }));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.' + k, vars);
  }
  async adjustDownload(itemId, action, extra) {
    if (extra === void 0) {
      extra = {};
    }
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/order-items/".concat(itemId, "/download"), _objectSpread({
        action
      }, extra));
      const item = this.order.items.find(i => i.id === itemId);
      if (item && r.data) {
        item.download_count = r.data.download_count;
        item.download_limit = r.data.download_limit;
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('orders.download_saved'));
    } catch (e) {
      var _e$response$error, _e$response3;
      const err = (_e$response$error = e == null || (_e$response3 = e.response) == null ? void 0 : _e$response3.error) != null ? _e$response$error : 'generic';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('orders.download_error_' + err, {
        fallback: 'Erro'
      }));
    } finally {
      m.redraw();
    }
  }
  view() {
    if (this.loading) return m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    });
    if (this.loadError) {
      return m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
        icon: "fa-exclamation-triangle",
        title: this.t('orders.load_error_title') || 'Falha ao carregar pedido',
        description: this.t('orders.load_error_' + this.loadError, {
          fallback: 'Não foi possível buscar o pedido. Verifique a conexão e tente novamente.'
        }),
        cta: {
          label: this.t('orders.retry') || 'Tentar novamente',
          icon: 'fa-sync-alt',
          onclick: () => {
            var _attrs$orderId, _attrs, _this$order2;
            return this.load((_attrs$orderId = (_attrs = this.attrs) == null ? void 0 : _attrs.orderId) != null ? _attrs$orderId : (_this$order2 = this.order) == null ? void 0 : _this$order2.id);
          }
        }
      });
    }
    if (!this.order) return m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    });
    const o = this.order;
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const baseAbs = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/admin' + base;
    return m("div", {
      className: "MarketplaceAdmin-orderDetail"
    }, m("p", null, m("a", {
      href: baseAbs + '?tab=orders',
      onclick: e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        m.route.set(base + '?tab=orders');
      }
    }, "\u2190 ", this.t('orders.title'))), m("h2", null, "#", o.id, " \u2014 ", o.reference), m("p", {
      className: "helpText"
    }, o.created_at && new Date(o.created_at).toLocaleString(), o.paid_at && m("span", null, ' ', "\xB7 ", this.t('orders.paid_at'), ": ", new Date(o.paid_at).toLocaleString())), m("div", {
      className: "MarketplaceAdmin-row2"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('orders.status')), m("select", {
      className: "FormControl",
      value: o.status,
      onchange: e => o.status = e.target.value
    }, ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'].map(s => m("option", {
      key: s
    }, s)))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('orders.payment')), m("select", {
      className: "FormControl",
      value: o.payment_status,
      onchange: e => o.payment_status = e.target.value
    }, ['pending', 'paid', 'failed', 'refunded'].map(s => m("option", {
      key: s
    }, s))))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.saving,
      onclick: () => this.save()
    }, this.t('orders.update')), m("h3", null, this.t('orders.items')), m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('orders.item_product')), m("th", null, this.t('orders.item_qty')), m("th", null, this.t('orders.item_price')), m("th", null, this.t('orders.item_total')), m("th", null, this.t('orders.item_downloads')))), m("tbody", null, o.items.map(it => m("tr", {
      key: it.id
    }, m("td", null, it.product_name, m("small", {
      style: {
        display: 'block',
        color: 'var(--mp-muted)'
      }
    }, it.product_type)), m("td", null, it.quantity), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(it.price)), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(it.price * it.quantity)), m("td", null, it.product_type === 'digital' ? this.renderDownloadControls(it) : '-'))))), m("h3", null, this.t('orders.customer')), m("address", null, o.full_name, m("br", null), o.email, m("br", null), o.phone, m("br", null), o.address1 && m('[', null, o.address1, o.address2 ? ', ' + o.address2 : '', m("br", null), o.city, " ", o.postcode, m("br", null), o.country)), m("h3", null, this.t('orders.totals')), m("p", null, this.t('orders.totals_breakdown', {
      subtotal: (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.subtotal),
      shipping: (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.shipping_cost),
      total: (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(o.total)
    })), o.has_manual_activation && this.renderActivationPanel());
  }
  renderActivationPanel() {
    if (this.actLoading || !this.actData) {
      return m("div", {
        className: "MpActPanel"
      }, m("div", {
        className: "MpActPanel-header"
      }, m("h3", null, this.t('orders.activation_title'))), m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
        variant: "table",
        rows: 5
      }));
    }
    const d = this.actData;
    const act = d.activation;
    const isActivated = (act == null ? void 0 : act.status) === 'activated';
    return m("div", {
      className: "MpActPanel ".concat(isActivated ? 'MpActPanel--activated' : 'MpActPanel--pending')
    }, m("div", {
      className: "MpActPanel-header"
    }, m("h3", null, m("i", {
      className: isActivated ? 'fas fa-check-circle' : 'fas fa-bolt'
    }), " ", this.t('orders.activation_title')), m("span", {
      className: "MpActPanel-status MpActPanel-status--".concat(isActivated ? 'activated' : 'pending')
    }, m("span", {
      className: "MpActPanel-status-dot"
    }), isActivated ? this.t('orders.activation_activated') : this.t('orders.activation_pending'))), m("div", {
      className: "MpActPanel-section"
    }, m("label", {
      className: "MpActPanel-label"
    }, m("i", {
      className: "fas fa-sticky-note"
    }), " ", this.t('orders.activation_notes_label')), m("textarea", {
      className: "FormControl",
      rows: "3",
      placeholder: this.t('orders.activation_notes_placeholder'),
      value: this.actNotes,
      disabled: isActivated,
      oninput: e => {
        this.actNotes = e.target.value;
      }
    })), m("div", {
      className: "MpActPanel-section"
    }, m("label", {
      className: "MpActPanel-label"
    }, m("i", {
      className: "fas fa-list-ul"
    }), " ", this.t('orders.activation_values_title') || 'Dados a entregar ao cliente'), d.fields.length === 0 ? m("div", {
      className: "MpActPanel-empty"
    }, m("i", {
      className: "fas fa-info-circle"
    }), " ", this.t('orders.activation_no_fields')) : m("div", {
      className: "MpActPanel-fields"
    }, d.fields.map(f => {
      var _this$actValueMap$f$i2, _this$actValueMap$f$i3;
      const fromCustomer = !!f.prompt_at_checkout;
      return m("div", {
        className: "MpActPanel-field ".concat(fromCustomer ? 'MpActPanel-field--customer' : ''),
        key: f.id
      }, m("div", {
        className: "MpActPanel-field-head"
      }, m("span", {
        className: "MpActPanel-field-label"
      }, f.label), f.required && m("span", {
        className: "MpActPanel-field-required",
        title: this.t('orders.activation_field_required')
      }, m("i", {
        className: "fas fa-asterisk"
      })), fromCustomer && m("span", {
        className: "MpActPanel-field-source"
      }, m("i", {
        className: "fas fa-user"
      }), " ", this.t('orders.activation_field_from_customer') || 'Preenchido pelo cliente')), f.type === 'textarea' ? m("textarea", {
        className: "FormControl",
        rows: "3",
        value: (_this$actValueMap$f$i2 = this.actValueMap[f.id]) != null ? _this$actValueMap$f$i2 : '',
        readonly: fromCustomer,
        disabled: !fromCustomer && isActivated,
        placeholder: this.t('orders.activation_field_value_placeholder'),
        oninput: e => {
          this.actValueMap[f.id] = e.target.value;
        }
      }) : m("input", {
        className: "FormControl",
        value: (_this$actValueMap$f$i3 = this.actValueMap[f.id]) != null ? _this$actValueMap$f$i3 : '',
        readonly: fromCustomer,
        disabled: !fromCustomer && isActivated,
        placeholder: this.t('orders.activation_field_value_placeholder'),
        oninput: e => {
          this.actValueMap[f.id] = e.target.value;
        }
      }), f.instruction_image_url && m("div", {
        className: "MpActPanel-manual"
      }, m("span", {
        className: "MpActPanel-manual-tag"
      }, m("i", {
        className: "fas fa-book-open"
      }), " ", this.t('orders.activation_manual_label') || 'Manual visual (visível ao cliente)'), m("a", {
        href: f.instruction_image_url,
        target: "_blank",
        rel: "noopener"
      }, m("img", {
        src: f.instruction_image_url,
        alt: f.label
      }))));
    }))), !isActivated && m("div", {
      className: "MpActPanel-footer"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.actMarkActivated,
      onchange: e => {
        this.actMarkActivated = e.target.checked;
        m.redraw();
      }
    }), m("span", {
      className: "MarketplaceToggle-track"
    }), m("span", {
      className: "MarketplaceToggle-label"
    }, this.t('orders.activation_mark_activated'), m("small", null, this.t('orders.activation_mark_hint')))), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.actSaving,
      onclick: () => this.saveActivation()
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('orders.activation_save'))), !['Cancelled', 'Refunded'].includes(this.order.status) && m("div", {
      className: "MpActPanel-cancel"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button MpBtn--danger",
      loading: this.actCancelling,
      onclick: () => this.cancelOrder()
    }, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('orders.cancel_order') || 'Cancelar pedido'), m("small", null, this.t('orders.cancel_order_hint') || 'Encerra o pedido e cancela todas as assinaturas vinculadas.')));
  }
  async cancelOrder() {
    if (this.actCancelling) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('orders.cancel_order_title') || 'Cancelar pedido',
      message: this.t('orders.cancel_order_confirm') || 'Cancelar este pedido? As assinaturas vinculadas também serão canceladas. Esta ação não pode ser desfeita.',
      confirmLabel: this.t('orders.cancel_order_action') || 'Cancelar pedido',
      danger: true
    });
    if (!ok) return;
    this.actCancelling = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/orders/".concat(this.order.id), {
        status: 'Cancelled'
      });
      this.order.status = r.data.status;
      this.order.payment_status = r.data.payment_status;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('orders.cancel_order_success') || 'Pedido cancelado.');
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('orders.cancel_order_error') || 'Não foi possível cancelar o pedido.');
    } finally {
      this.actCancelling = false;
      m.redraw();
    }
  }
  renderDownloadControls(it) {
    const unlimited = it.download_limit === 0;
    const exhausted = !unlimited && it.download_count >= it.download_limit;
    return m("div", {
      className: "MarketplaceAdmin-downloadCell"
    }, m("div", {
      className: "MarketplaceAdmin-downloadStatus"
    }, m("strong", null, it.download_count), m("span", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "/"), m("span", null, unlimited ? '∞' : it.download_limit), exhausted && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--disabled",
      style: {
        marginLeft: 6
      }
    }, this.t('orders.download_exhausted'))), m("div", {
      className: "MarketplaceAdmin-downloadActions"
    }, m("button", {
      type: "button",
      className: "Button Button--text",
      title: this.t('orders.download_grant'),
      onclick: () => {
        const n = parseInt(prompt(this.t('orders.download_grant_prompt'), '1') || '0', 10);
        if (n > 0) this.adjustDownload(it.id, 'grant', {
          amount: n
        });
      }
    }, m("i", {
      className: "fas fa-plus-circle"
    }), " ", this.t('orders.download_grant')), m("button", {
      type: "button",
      className: "Button Button--text",
      title: this.t('orders.download_reset'),
      onclick: async () => {
        const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
          title: this.t('orders.download_reset') || 'Zerar downloads',
          message: this.t('orders.download_reset_confirm'),
          confirmLabel: this.t('orders.download_reset') || 'Zerar'
        });
        if (ok) this.adjustDownload(it.id, 'reset');
      }
    }, m("i", {
      className: "fas fa-undo"
    }), " ", this.t('orders.download_reset')), unlimited ? m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => {
        const n = parseInt(prompt(this.t('orders.download_set_prompt'), '5') || '0', 10);
        if (n >= 0) this.adjustDownload(it.id, 'set_limit', {
          limit: n
        });
      }
    }, m("i", {
      className: "fas fa-sliders-h"
    }), " ", this.t('orders.download_set_limit')) : m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: async () => {
        const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
          title: this.t('orders.download_unlimited') || 'Downloads ilimitados',
          message: this.t('orders.download_unlimited_confirm'),
          confirmLabel: this.t('orders.download_unlimited') || 'Tornar ilimitado'
        });
        if (ok) this.adjustDownload(it.id, 'unlimited');
      }
    }, m("i", {
      className: "fas fa-infinity"
    }), " ", this.t('orders.download_unlimited'))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/OrderDetailView', OrderDetailView);

/***/ },

/***/ "./src/admin/components/views/OrdersView.tsx"
/*!***************************************************!*\
  !*** ./src/admin/components/views/OrdersView.tsx ***!
  \***************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ OrdersView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _RefundRequestsView__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./RefundRequestsView */ "./src/admin/components/views/RefundRequestsView.tsx");






class OrdersView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "orders", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "paymentStatus", '');
    // Sub-tab: "Pedidos" (lista) + "Reembolsos" (fila de pendentes).
    // Padrão: PackagesView/Licenças.
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "subTab", 'orders');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "refundsBadge", 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
  }
  oninit() {
    const sub = m.route.param('sub');
    if (sub === 'refunds') this.subTab = 'refunds';
    if (this.subTab === 'orders') this.load();
    this.loadRefundsBadge();
  }
  async loadRefundsBadge() {
    if (!flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_requests_enabled')) return;
    try {
      var _r$meta;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', '/marketplace/admin/refund-requests?status=pending');
      this.refundsBadge = ((_r$meta = r.meta) == null ? void 0 : _r$meta.pending_count) || 0;
      m.redraw();
    } catch (e) {
      // Badge é cosmético (contador no menu) — falha não bloqueia uso da aba.
      // Mas loga pra admin saber que tem um endpoint quebrado.
      console.warn('[marketplace admin] refund badge fetch failed:', e);
    }
  }
  switchSubTab(sub) {
    if (this.subTab === sub) return;
    this.subTab = sub;
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const url = base + '?tab=orders' + (sub === 'refunds' ? '&sub=refunds' : '');
    m.route.set(url, null, {
      replace: true
    });
    if (sub === 'orders') this.load();
    m.redraw();
  }
  renderSubNav() {
    if (!flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('marketplace_refund_requests_enabled')) return null;
    return m("div", {
      className: "MpSubNav"
    }, m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'orders' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('orders')
    }, m("i", {
      class: "fas fa-receipt"
    }), " ", flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.subnav_orders') || 'Pedidos'), m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'refunds' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('refunds')
    }, m("i", {
      class: "fas fa-undo-alt"
    }), " ", flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.subnav_refunds') || 'Reembolsos', this.refundsBadge > 0 && m("span", {
      class: "MpSubNav-badge"
    }, this.refundsBadge)));
  }
  async load() {
    var _r$data;
    this.loading = true;
    m.redraw();
    const p = new URLSearchParams();
    if (this.search) p.set('search', this.search);
    if (this.status) p.set('status', this.status);
    if (this.paymentStatus) p.set('payment_status', this.paymentStatus);
    const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', '/marketplace/admin/orders?' + p.toString());
    this.orders = (_r$data = r.data) != null ? _r$data : [];
    this.loading = false;
    m.redraw();
  }
  view() {
    if (this.subTab === 'refunds') {
      return m('[', null, this.renderSubNav(), m(_RefundRequestsView__WEBPACK_IMPORTED_MODULE_5__["default"], null));
    }

    // base = path relativo (usado em m.route.set, dentro do SPA)
    // baseAbs = URL absoluta com /admin/ (usada em href, pra middle-click
    // / copy-link funcionar corretamente)
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const baseAbs = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/admin' + base;
    return m('[', null, this.renderSubNav(), m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.title')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m("input", {
      className: "FormControl",
      placeholder: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.search'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    }), m("select", {
      className: "FormControl",
      value: this.status,
      onchange: e => {
        this.status = e.target.value;
        this.load();
      }
    }, m("option", {
      value: ""
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.filter_status_all')), m("option", {
      value: "Pending"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status_pending')), m("option", {
      value: "Processing"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status_processing')), m("option", {
      value: "Shipped"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status_shipped')), m("option", {
      value: "Delivered"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status_delivered')), m("option", {
      value: "Cancelled"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status_cancelled')), m("option", {
      value: "Refunded"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status_refunded'))), m("select", {
      className: "FormControl",
      value: this.paymentStatus,
      onchange: e => {
        this.paymentStatus = e.target.value;
        this.load();
      }
    }, m("option", {
      value: ""
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.filter_payment_all')), m("option", {
      value: "pending"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.pay_pending')), m("option", {
      value: "paid"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.pay_paid')), m("option", {
      value: "failed"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.pay_failed')), m("option", {
      value: "refunded"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.pay_refunded'))))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.orders.length === 0 ? m("p", null, m("em", null, "\u2014")) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.reference')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.customer')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.status')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.payment')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.total')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.date')), m("th", null))), m("tbody", null, this.orders.map(o => m("tr", {
      key: o.id
    }, m("td", null, o.id), m("td", null, o.reference), m("td", null, o.customer), m("td", null, m("span", {
      className: "MarketplaceBadge MarketplaceBadge--".concat(o.status.toLowerCase())
    }, o.status)), m("td", null, m("span", {
      className: "MarketplaceBadge MarketplaceBadge--".concat(o.payment_status)
    }, o.payment_status)), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(o.total)), m("td", null, new Date(o.created_at).toLocaleString()), m("td", null, m("a", {
      className: "Button Button--text",
      href: baseAbs + '?tab=orders&order=' + o.id,
      onclick: e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        m.route.set(base + '?tab=orders&order=' + o.id);
      }
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.orders.view'))))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/OrdersView', OrdersView);

/***/ },

/***/ "./src/admin/components/views/PackageAccessView.tsx"
/*!**********************************************************!*\
  !*** ./src/admin/components/views/PackageAccessView.tsx ***!
  \**********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PackageAccessView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");





class PackageAccessView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "data", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    this.load();
  }
  async load() {
    this.loading = true;
    const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', "/marketplace/admin/products/".concat(this.attrs.productId, "/access"));
    this.data = r.data;
    this.loading = false;
    m.redraw();
  }
  t(k) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.packages.' + k);
  }
  async cancelSub(subId, mode) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_4__.confirmAsync)({
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.cancel_title') || 'Cancelar assinatura',
      message: mode === 'now' ? flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.confirm_cancel_now') : flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.confirm_cancel_eop'),
      confirmLabel: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.cancel_action') || 'Cancelar',
      danger: mode === 'now'
    });
    if (!ok) return;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('DELETE', "/marketplace/admin/subscriptions/".concat(subId), {
        mode
      });
      const row = this.data.subscriptions.find(s => s.subscription_id === subId);
      if (row) Object.assign(row, {
        status: r.data.status,
        cancel_at_period_end: r.data.cancel_at_period_end
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.cancelled'));
    } catch (_unused) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.cancel_error'));
    }
    m.redraw();
  }
  view() {
    if (this.loading || !this.data) return m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    });
    const _this$data = this.data,
      product = _this$data.product,
      one_time = _this$data.one_time,
      subscriptions = _this$data.subscriptions;
    return m('[', null, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.attrs.onBack(),
      style: {
        marginRight: 8,
        color: 'var(--mp-muted)'
      }
    }, m("i", {
      className: "fas fa-arrow-left"
    })), product.name, m("small", {
      style: {
        color: 'var(--mp-muted)',
        fontSize: 14,
        fontWeight: 400,
        marginLeft: 8
      }
    }, m("code", null, product.package_name)))), m("section", {
      style: {
        marginBottom: 24
      }
    }, m("h3", null, this.t('subscriptions_tab'), " (", subscriptions.length, ")"), subscriptions.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('no_subs')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('user')), m("th", null, this.t('status')), m("th", null, this.t('started_at')), m("th", null, this.t('ends_at')), m("th", null))), m("tbody", null, subscriptions.map(s => m("tr", {
      key: s.subscription_id
    }, m("td", null, m("strong", null, s.username), m("br", null), m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, s.email)), m("td", null, m("span", {
      className: "MarketplaceBadge MarketplaceBadge--".concat(this.statusClass(s.status))
    }, s.status), s.cancel_at_period_end && m("small", {
      style: {
        display: 'block',
        color: 'var(--mp-warning)',
        marginTop: 2
      }
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.ends_after_period'))), m("td", null, s.started_at ? new Date(s.started_at).toLocaleDateString() : '-'), m("td", null, s.ended_at ? m("span", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, new Date(s.ended_at).toLocaleDateString()) : s.ends_at ? new Date(s.ends_at).toLocaleDateString() : '-'), m("td", null, s.can_cancel && !s.cancel_at_period_end && m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.cancelSub(s.subscription_id, 'end_of_period')
    }, m("i", {
      className: "fas fa-hourglass-end"
    }), " ", this.t('cancel_eop')), s.can_cancel && m("button", {
      type: "button",
      className: "Button Button--text",
      style: {
        color: 'var(--mp-danger)'
      },
      onclick: () => this.cancelSub(s.subscription_id, 'now')
    }, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('cancel_now')))))))), m("section", null, m("h3", null, this.t('one_time_tab'), " (", one_time.length, ")"), one_time.length === 0 ? m("p", {
      className: "helpText"
    }, this.t('no_one_time')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('user')), m("th", null, this.t('order')), m("th", null, this.t('purchased_at')))), m("tbody", null, one_time.map((o, i) => m("tr", {
      key: i
    }, m("td", null, m("strong", null, o.username), m("br", null), m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, o.email)), m("td", null, m("code", null, o.order_ref)), m("td", null, o.started_at ? new Date(o.started_at).toLocaleDateString() : '-')))))));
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
flarum.reg.add('ramon-marketplace', 'admin/components/views/PackageAccessView', PackageAccessView);

/***/ },

/***/ "./src/admin/components/views/PackagesView.tsx"
/*!*****************************************************!*\
  !*** ./src/admin/components/views/PackagesView.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PackagesView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _PackageAccessView__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./PackageAccessView */ "./src/admin/components/views/PackageAccessView.tsx");
/* harmony import */ var _LicensesView__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./LicensesView */ "./src/admin/components/views/LicensesView.tsx");









class PackagesView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "packages", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "billingCycle", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "showing", null);
    // package currently expanded in access view
    // Sub-tab dentro de Pacotes Composer: agrupa "Pacotes" + "Licenças"
    // (licenças são metadados dos pacotes — fica natural junto).
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "subTab", 'packages');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    // Aceita 2 caminhos de URL pra abrir na aba Licenças:
    //   - ?tab=packages&sub=licenses (forma nova/canônica)
    //   - ?tab=licenses              (forma legada — bookmarks antigos)
    const sub = m.route.param('sub');
    const tab = m.route.param('tab');
    if (sub === 'licenses' || tab === 'licenses') this.subTab = 'licenses';
    if (this.subTab === 'packages') this.load();
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.billingCycle) params.set('billing_cycle', this.billingCycle);
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/packages?' + params.toString());
      this.packages = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      var _e$response;
      this.packages = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.packages.' + k, vars);
  }
  composerUrl() {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl').replace(/\/$/, '') + '/api/marketplace/composer';
  }
  copy(text) {
    var _navigator$clipboard;
    (_navigator$clipboard = navigator.clipboard) == null || _navigator$clipboard.writeText(text);
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
      type: 'success'
    }, this.t('copied') || 'Copiado');
  }
  switchSubTab(sub) {
    if (this.subTab === sub) return;
    this.subTab = sub;
    // Atualiza URL pra permitir bookmark/refresh manter a tab ativa.
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const url = base + '?tab=packages' + (sub === 'licenses' ? '&sub=licenses' : '');
    m.route.set(url, null, {
      replace: true
    });
    if (sub === 'packages') this.load();
    m.redraw();
  }
  renderSubNav() {
    return m("div", {
      className: "MpSubNav"
    }, m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'packages' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('packages')
    }, m("i", {
      class: "fab fa-php"
    }), " ", this.t('subnav_packages') || 'Pacotes'), m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'licenses' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('licenses')
    }, m("i", {
      class: "fas fa-key"
    }), " ", this.t('subnav_licenses') || 'Licenças'));
  }
  view() {
    if (this.showing) {
      return m(_PackageAccessView__WEBPACK_IMPORTED_MODULE_7__["default"], {
        productId: this.showing.id,
        productName: this.showing.product_name,
        packageName: this.showing.package_name,
        onBack: () => {
          this.showing = null;
          this.load();
        }
      });
    }

    // Sub-tab: Licenças → delega pro componente original
    if (this.subTab === 'licenses') {
      return m('[', null, this.renderSubNav(), m(_LicensesView__WEBPACK_IMPORTED_MODULE_8__["default"], {
        page: this.attrs.page
      }));
    }
    return m('[', null, this.renderSubNav(), m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, this.t('title')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m("select", {
      className: "FormControl",
      value: this.billingCycle,
      onchange: e => {
        this.billingCycle = e.target.value;
        this.load();
      }
    }, m("option", {
      value: ""
    }, this.t('all_cycles')), m("option", {
      value: "one_time"
    }, this.t('billing_one_time') || 'Compra única'), m("option", {
      value: "monthly"
    }, this.t('billing_monthly') || 'Mensal'), m("option", {
      value: "yearly"
    }, this.t('billing_yearly') || 'Anual')), m("input", {
      className: "FormControl",
      placeholder: this.t('search'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    }))), m("div", {
      className: "MarketplaceAdmin-packagesHeader"
    }, m("div", null, m("strong", null, this.t('endpoint')), m("code", null, this.composerUrl())), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      icon: "fas fa-copy",
      onclick: () => this.copy(this.composerUrl())
    }, this.t('copy') || 'Copiar')), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.error ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fa-exclamation-triangle",
      title: this.t('load_error') || 'Falha ao carregar pacotes.',
      cta: {
        label: this.t('retry') || 'Tentar novamente',
        icon: 'fa-sync-alt',
        onclick: () => this.load()
      }
    }) : this.packages.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fab fa-php",
      title: this.t('empty'),
      description: this.t('empty_hint')
    }) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('package')), m("th", null, this.t('cycle')), m("th", null, this.t('price')), m("th", null, this.t('version')), m("th", null, this.t('active_subs')), m("th", null, this.t('one_time_buyers')), m("th", null, this.t('revenue')), m("th", null))), m("tbody", null, this.packages.map(p => m("tr", {
      key: p.id,
      className: p.active ? '' : 'is-inactive'
    }, m("td", null, m("code", {
      className: "MarketplaceAdmin-packageName"
    }, p.package_name), m("br", null), m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, p.product_name), !p.active && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--disabled",
      style: {
        marginLeft: 6
      }
    }, this.t('inactive')), !p.has_file && m("span", {
      className: "MarketplaceBadge",
      style: {
        marginLeft: 6,
        background: 'var(--mp-warning-soft)',
        color: 'var(--mp-warning)'
      }
    }, this.t('no_file'))), m("td", null, m("span", {
      className: 'MarketplaceBadge MarketplaceBadge--' + this.cycleClass(p.billing_cycle)
    }, this.cycleLabel(p.billing_cycle))), m("td", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_6__.formatMoney)(p.price)), m("td", null, p.version ? m("code", {
      style: {
        fontSize: 11
      }
    }, p.version) : '-'), m("td", null, p.billing_cycle === 'one_time' ? '-' : m('[', null, m("strong", null, p.subs.active), p.subs.past_due > 0 && m("span", {
      style: {
        color: 'var(--mp-warning)',
        marginLeft: 4
      },
      title: this.t('past_due')
    }, "+", p.subs.past_due))), m("td", null, p.one_time_buyers || '-'), m("td", null, p.one_time_revenue > 0 ? (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_6__.formatMoney)(p.one_time_revenue) : '-'), m("td", null, m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.showing = p,
      title: this.t('view_access')
    }, m("i", {
      className: "fas fa-users"
    }), " ", this.t('view_access')), m("button", {
      type: "button",
      className: "Button Button--text",
      onclick: () => this.copy("composer require ".concat(p.package_name)),
      title: this.t('copy_require')
    }, m("i", {
      className: "fas fa-terminal"
    }))))))));
  }
  cycleLabel(c) {
    switch (c) {
      case 'monthly':
        return this.t('billing_monthly') || 'Mensal';
      case 'yearly':
        return this.t('billing_yearly') || 'Anual';
      default:
        return this.t('billing_one_time') || 'Única';
    }
  }
  cycleClass(c) {
    switch (c) {
      case 'monthly':
      case 'yearly':
        return 'digital';
      default:
        return 'physical';
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/PackagesView', PackagesView);

/***/ },

/***/ "./src/admin/components/views/PayoutsView.tsx"
/*!****************************************************!*\
  !*** ./src/admin/components/views/PayoutsView.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PayoutsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");





/**
 * Ledger de repasses do admin: lista os Transfers por (pedido, vendedor) com
 * status, e permite reprocessar repasses retidos/falhos.
 */
class PayoutsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "payouts", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "statusFilter", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "retryingId", null);
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.payouts.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const q = this.statusFilter ? '?status=' + this.statusFilter : '';
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/payouts' + q);
      this.payouts = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.payouts = [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('load_failed'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async retry(p) {
    this.retryingId = p.id;
    m.redraw();
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/admin/payouts/".concat(p.id, "/retry"));
      Object.assign(p, (_r$data2 = r.data) != null ? _r$data2 : {});
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('retried'));
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('retry_failed'));
    } finally {
      this.retryingId = null;
      m.redraw();
    }
  }
  money(v, currency) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency || 'BRL'
    }).format(v);
  }
  view() {
    return m('[', null, m("h2", null, this.t('title')), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('intro')), m("div", {
      className: "MarketplaceAdmin-newCategory"
    }, m("select", {
      className: "FormControl",
      value: this.statusFilter,
      onchange: e => {
        this.statusFilter = e.target.value;
        this.load();
      }
    }, [m("option", {
      key: "__static",
      value: ""
    }, this.t('filter_all')), ...['held', 'paid', 'failed', 'reversed', 'cancelled'].map(s => m("option", {
      key: s,
      value: s
    }, this.t('status_' + s)))])), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    }) : this.payouts.length === 0 ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, this.t('empty')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_order')), m("th", null, this.t('col_seller')), m("th", null, this.t('col_amount')), m("th", null, this.t('col_fee')), m("th", null, this.t('col_status')), m("th", null))), m("tbody", null, this.payouts.map(p => {
      var _p$seller;
      return m("tr", {
        key: p.id
      }, m("td", null, p.order_reference || '#' + p.order_id), m("td", null, ((_p$seller = p.seller) == null ? void 0 : _p$seller.store_name) || '-'), m("td", null, this.money(p.amount, p.currency)), m("td", null, this.money(p.application_fee_amount, p.currency)), m("td", null, m("span", {
        className: 'MarketplaceBadge MarketplaceBadge--' + (p.status === 'paid' ? 'paid' : p.status === 'failed' ? 'failed' : p.status === 'reversed' || p.status === 'cancelled' ? 'refunded' : 'pending')
      }, this.t('status_' + p.status)), p.status === 'held' && p.release_at && m("div", {
        className: "MarketplaceAdmin-help"
      }, this.t('releases_on', {
        date: new Date(p.release_at).toLocaleDateString('pt-BR')
      }))), m("td", null, (p.status === 'held' || p.status === 'failed') && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
        className: "Button Button--small",
        loading: this.retryingId === p.id,
        onclick: () => this.retry(p)
      }, this.t('retry'))));
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/PayoutsView', PayoutsView);

/***/ },

/***/ "./src/admin/components/views/PlansView.tsx"
/*!**************************************************!*\
  !*** ./src/admin/components/views/PlansView.tsx ***!
  \**************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PlansView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _PlanFormModal__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../PlanFormModal */ "./src/admin/components/PlanFormModal.tsx");









/**
 * Aba "Planos" (tiers). Um plano é um produto que concede um grupo do Flarum
 * e/ou dispara um webhook externo. Esta tela lista só esses produtos e abre o
 * PlanFormModal (modal próprio e enxuto) para criar/editar. Defina preço e ciclo
 * (mensal/anual/único) e vários produtos-plano = vários níveis.
 */
class PlansView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "plans", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "groups", {});
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", null);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.plans.' + k, vars);
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      var _p$data;
      const p = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/plans');
      this.plans = (_p$data = p.data) != null ? _p$data : [];
      await this.loadGroups();
    } catch (e) {
      var _e$response;
      this.plans = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async loadGroups() {
    try {
      const groups = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().store.find('groups');
      this.groups = {};
      (groups || []).forEach(g => {
        this.groups[Number(g.id())] = g.nameSingular();
      });
    } catch (_unused) {
      this.groups = {};
    }
  }
  openForm(plan) {
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_PlanFormModal__WEBPACK_IMPORTED_MODULE_8__["default"], {
      plan,
      onSaved: () => this.load()
    });
  }

  /** Desativar/ativar sem remover: o plano some da loja mas continua no banco. */
  async toggleActive(p) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(p.id), {
        active: !p.active
      });
      p.active = !p.active;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t(p.active ? 'activated' : 'deactivated') || (p.active ? 'Plano ativado.' : 'Plano desativado.'));
      m.redraw();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('toggle_error') || 'Falha ao alterar o plano.');
    }
  }

  /** Apagar de verdade (hard-delete). Sem compras: some do banco. Com compras:
   *  o backend arquiva no lugar (FK RESTRICT) e avisamos o admin. */
  async removeHard(p) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('confirm_delete_title') || 'Apagar plano',
      message: this.t('confirm_delete_hard') || 'Apagar este plano do banco de dados? Esta ação não pode ser desfeita.',
      confirmLabel: this.t('delete_hard') || 'Apagar',
      danger: true
    });
    if (!ok) return;
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(p.id, "?hard=1"));
      if (r != null && (_r$data = r.data) != null && _r$data.hard_deleted) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'success'
        }, this.t('deleted') || 'Plano apagado.');
      } else {
        // Tinha compras/assinaturas: foi arquivado em vez de apagado.
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'warning'
        }, this.t('archived_instead') || 'O plano tinha compras, então foi desativado (não pode ser apagado sem perder o histórico).');
      }
      this.load();
    } catch (_unused3) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('delete_error') || 'Falha ao remover o plano.');
    }
  }
  cycleLabel(p) {
    if (p.billing_cycle === 'monthly') return this.t('cycle_monthly') || 'Mensal';
    if (p.billing_cycle === 'yearly') return this.t('cycle_yearly') || 'Anual';
    return this.t('cycle_one_time') || 'Único';
  }
  view() {
    return m('[', null, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("div", null, m("h2", null, this.t('title') || 'Planos'), m("p", {
      className: "MarketplaceAdmin-subtitle"
    }, this.t('subtitle') || 'Níveis de assinatura que concedem um grupo do Flarum e/ou disparam um webhook.')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      onclick: () => this.openForm(null)
    }, this.t('new') || 'Novo plano'))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 4
    }) : this.error ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__["default"], {
      icon: "fa-exclamation-triangle",
      title: this.t('load_error') || 'Falha ao carregar os planos.',
      cta: {
        label: this.t('retry') || 'Tentar novamente',
        icon: 'fa-sync-alt',
        onclick: () => this.load()
      }
    }) : this.plans.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__["default"], {
      icon: "fa-layer-group",
      title: this.t('empty_title') || 'Nenhum plano ainda',
      description: this.t('empty_hint') || 'Crie um plano para conceder um grupo do Flarum (badge/permissões) e/ou disparar um webhook ao ativar/cancelar. Defina preço e ciclo (mensal/anual/único).',
      cta: {
        label: this.t('new') || 'Novo plano',
        icon: 'fa-plus',
        onclick: () => this.openForm(null)
      }
    }) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, this.t('col_name') || 'Plano'), m("th", null, this.t('col_price') || 'Preço'), m("th", null, this.t('col_cycle') || 'Ciclo'), m("th", null, this.t('col_group') || 'Grupo concedido'), m("th", null, this.t('col_webhook') || 'Webhook'), m("th", null, this.t('col_active') || 'Ativo'), m("th", null))), m("tbody", null, this.plans.map(p => m("tr", {
      key: p.id
    }, m("td", null, p.id), m("td", null, p.name), m("td", null, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_7__.formatMoney)(p.price))), m("td", null, this.cycleLabel(p)), m("td", null, p.grants_group_id ? m("span", {
      className: "MarketplaceBadge"
    }, m("i", {
      className: "fas fa-user-shield"
    }), " ", this.groups[p.grants_group_id] || '#' + p.grants_group_id) : m("span", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "\u2014")), m("td", null, p.plan_webhook_url ? m("i", {
      className: "fas fa-check",
      style: {
        color: '#16a34a'
      },
      title: p.plan_webhook_url
    }) : m("span", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "\u2014")), m("td", null, m("span", {
      style: {
        color: p.active ? '#16a34a' : 'var(--mp-muted)'
      }
    }, p.active ? this.t('active_yes') || 'Sim' : this.t('active_no') || 'Não')), m("td", null, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon",
      icon: "fas fa-edit",
      title: this.t('edit') || 'Editar',
      onclick: () => this.openForm(p)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon",
      icon: p.active ? 'fas fa-eye-slash' : 'fas fa-eye',
      title: this.t(p.active ? 'deactivate' : 'activate') || (p.active ? 'Desativar' : 'Ativar'),
      onclick: () => this.toggleActive(p)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--icon MarketplaceAdmin-danger",
      icon: "fas fa-trash",
      title: this.t('delete_hard') || 'Apagar',
      onclick: () => this.removeHard(p)
    })))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/PlansView', PlansView);

/***/ },

/***/ "./src/admin/components/views/PoolDetailView.tsx"
/*!*******************************************************!*\
  !*** ./src/admin/components/views/PoolDetailView.tsx ***!
  \*******************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PoolDetailView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");






/**
 * Gerencia o pool de assets de um único produto unique_per_buyer.
 * - Stats no topo (disponíveis / entregues / total)
 * - Dropzone multi-arquivo
 * - Lista com filtro (todos / disponíveis / entregues)
 * - Delete individual (só não-claimed)
 *
 * Reusa as rotas /admin/products/:id/assets que já existiam.
 */
class PoolDetailView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "pool", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "uploading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "pendingFiles", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "filter", 'all');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "dragOver", false);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.pool.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/products/".concat(this.attrs.productId, "/assets"));
      this.pool = r.data;
    } catch (e) {
      this.pool = {
        available: 0,
        claimed: 0,
        total: 0,
        assets: []
      };
    }
    this.loading = false;
    m.redraw();
  }
  async upload() {
    if (this.pendingFiles.length === 0 || this.uploading) return;
    this.uploading = true;
    m.redraw();
    try {
      const fd = new FormData();
      for (const f of this.pendingFiles) fd.append('files[]', f);
      const res = await fetch(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(this.attrs.productId, "/assets"), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken
        },
        body: fd
      });
      if (!res.ok) throw new Error('upload_failed');
      this.pendingFiles = [];
      await this.load();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('uploaded') || 'Arquivos enviados pro pool');
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('upload_error') || 'Falha no upload');
    } finally {
      this.uploading = false;
      m.redraw();
    }
  }
  async deleteAsset(asset) {
    if (asset.claimed) return;
    if (!confirm(this.t('delete_confirm') || 'Remover este arquivo do pool? Só funciona se ainda não foi entregue.')) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(this.attrs.productId, "/assets/").concat(asset.id));
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'error');
    }
  }
  formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }
  filteredAssets() {
    if (!this.pool) return [];
    let list = this.pool.assets;
    if (this.filter === 'available') list = list.filter(a => !a.claimed);
    if (this.filter === 'claimed') list = list.filter(a => a.claimed);
    if (this.search.trim()) {
      const q = this.search.toLowerCase();
      list = list.filter(a => (a.filename || '').toLowerCase().includes(q));
    }
    return list;
  }
  view() {
    var _pool$available, _pool$claimed, _pool$total;
    const pool = this.pool;
    const list = this.filteredAssets();
    return m('[', null, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("div", null, m("button", {
      type: "button",
      className: "Button Button--text MpAdmin-poolBackBtn",
      onclick: () => this.attrs.onBack()
    }, m("i", {
      className: "fas fa-arrow-left"
    }), " ", this.t('back') || 'Voltar'), m("h2", {
      style: {
        marginTop: 6
      }
    }, m("i", {
      className: "fas fa-ticket-alt"
    }), " ", this.attrs.productName))), m("div", {
      className: "MpAdmin-poolStats",
      style: {
        marginBottom: 16
      }
    }, m("span", null, m("strong", null, (_pool$available = pool == null ? void 0 : pool.available) != null ? _pool$available : '–'), " ", this.t('stat_available') || 'disponíveis'), m("span", null, m("strong", null, (_pool$claimed = pool == null ? void 0 : pool.claimed) != null ? _pool$claimed : '–'), " ", this.t('stat_claimed') || 'entregues'), m("span", null, m("strong", null, (_pool$total = pool == null ? void 0 : pool.total) != null ? _pool$total : '–'), " ", this.t('stat_total') || 'total')), m("div", {
      className: 'MarketplaceDropzone ' + (this.dragOver ? 'dragover' : ''),
      ondragover: e => {
        e.preventDefault();
        this.dragOver = true;
      },
      ondragleave: () => this.dragOver = false,
      ondrop: e => {
        var _e$dataTransfer;
        e.preventDefault();
        this.dragOver = false;
        const fl = (_e$dataTransfer = e.dataTransfer) == null ? void 0 : _e$dataTransfer.files;
        if (fl) this.pendingFiles = Array.from(fl);
      }
    }, m("input", {
      type: "file",
      multiple: true,
      onchange: e => {
        const fl = e.target.files;
        this.pendingFiles = fl ? Array.from(fl) : [];
      }
    }), m("i", {
      className: "fas fa-layer-group MarketplaceDropzone-icon"
    }), m("div", {
      className: "MarketplaceDropzone-title"
    }, this.t('drop_or_click') || 'Solte ou clique pra adicionar arquivos ao pool'), m("div", {
      className: "MarketplaceDropzone-hint"
    }, this.t('dropzone_hint') || 'Cada arquivo será entregue uma única vez. Ex: 100 PDFs com QR único.')), this.pendingFiles.length > 0 && m("div", {
      className: "MpAdmin-poolPending"
    }, m("span", null, m("strong", null, this.pendingFiles.length), " ", this.t('files_selected') || 'arquivo(s) prontos pra envio', m("small", {
      style: {
        marginLeft: 8,
        color: 'var(--mp-muted)'
      }
    }, this.formatSize(this.pendingFiles.reduce((sum, f) => sum + f.size, 0)))), m("div", {
      style: {
        display: 'flex',
        gap: 8
      }
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      onclick: () => {
        this.pendingFiles = [];
      },
      disabled: this.uploading
    }, this.t('clear') || 'Limpar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.uploading,
      onclick: () => this.upload()
    }, m("i", {
      className: "fas fa-upload"
    }), " ", this.t('upload') || 'Enviar pro pool'))), m("div", {
      className: "MpAdmin-poolFilters"
    }, m("div", {
      className: "MpAdmin-poolFilterTabs"
    }, ['all', 'available', 'claimed'].map(f => m("button", {
      key: f,
      type: "button",
      className: 'MpAdmin-poolFilterTab ' + (this.filter === f ? 'active' : ''),
      onclick: () => {
        this.filter = f;
      }
    }, f === 'all' ? this.t('filter_all') || 'Todos' : null, f === 'available' ? this.t('filter_available') || 'Disponíveis' : null, f === 'claimed' ? this.t('filter_claimed') || 'Entregues' : null, pool && m("span", {
      className: "MpAdmin-poolFilterCount"
    }, f === 'all' ? pool.total : null, f === 'available' ? pool.available : null, f === 'claimed' ? pool.claimed : null)))), m("input", {
      className: "FormControl MpAdmin-poolSearch",
      placeholder: this.t('search_files') || 'Buscar arquivo...',
      value: this.search,
      oninput: e => this.search = e.target.value
    })), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : list.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fa-folder-open",
      title: this.t('empty_files_title') || 'Nada por aqui',
      description: pool && pool.total === 0 ? this.t('empty_files_hint_new') || 'Suba arquivos no uploader acima pra começar.' : this.t('empty_files_hint_filter') || 'Nenhum arquivo bate com o filtro atual.'
    }) : m("table", {
      className: "MarketplaceAdmin-table MpAdmin-poolTable"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_filename') || 'Arquivo'), m("th", null, this.t('col_size') || 'Tamanho'), m("th", null, this.t('col_status') || 'Status'), m("th", null, this.t('col_claimed_at') || 'Entregue em'), m("th", null, this.t('col_order') || 'Pedido'), m("th", null))), m("tbody", null, list.map(a => m("tr", {
      key: a.id
    }, m("td", null, m("i", {
      className: "fas fa-file",
      style: {
        color: 'var(--mp-muted)',
        marginRight: 6
      }
    }), a.filename), m("td", null, this.formatSize(a.file_size || 0)), m("td", null, a.claimed ? m("span", {
      className: "MpAdmin-pill MpAdmin-pill--claimed"
    }, this.t('claimed') || 'Entregue') : m("span", {
      className: "MpAdmin-pill MpAdmin-pill--available"
    }, this.t('available') || 'Disponível')), m("td", null, a.claimed_at ? m("small", null, new Date(a.claimed_at).toLocaleString()) : m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "\u2014")), m("td", null, a.order_id ? m("a", {
      href: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('baseUrl') + '/admin' + flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
        id: 'ramon-marketplace'
      }) + '?tab=orders&order=' + a.order_id,
      onclick: e => {
        // Click normal: navega no SPA (sem reload). Middle-click
        // / Ctrl+click: browser usa o href absoluto e abre numa
        // nova aba do admin corretamente.
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        m.route.set(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().route('extension', {
          id: 'ramon-marketplace'
        }) + '?tab=orders&order=' + a.order_id);
      }
    }, m("code", null, "#", a.order_id)) : m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "\u2014")), m("td", {
      style: {
        textAlign: 'right'
      }
    }, !a.claimed && m("button", {
      type: "button",
      className: "Button Button--icon Button--danger",
      title: this.t('delete') || 'Remover do pool',
      onclick: () => this.deleteAsset(a)
    }, m("i", {
      className: "fas fa-trash"
    }))))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/PoolDetailView', PoolDetailView);

/***/ },

/***/ "./src/admin/components/views/PoolView.tsx"
/*!*************************************************!*\
  !*** ./src/admin/components/views/PoolView.tsx ***!
  \*************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ PoolView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _PoolDetailView__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./PoolDetailView */ "./src/admin/components/views/PoolDetailView.tsx");







/**
 * Página dedicada de controle de estoque dos pools unique_per_buyer.
 * Lista todos os produtos pool com barra de progresso, alertas e
 * drill-in pra gerenciar arquivos de cada um.
 */
class PoolView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "rows", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "filter", 'all');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "managingId", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.pool.' + k, vars);
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    const params = new URLSearchParams();
    params.set('pool', '1');
    if (this.search) params.set('search', this.search);
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/products?' + params.toString());
      this.rows = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      var _e$response;
      this.rows = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  filteredRows() {
    return this.rows.filter(p => {
      var _p$pool_total, _p$pool_available;
      const total = Number((_p$pool_total = p.pool_total) != null ? _p$pool_total : 0);
      const avail = Number((_p$pool_available = p.pool_available) != null ? _p$pool_available : 0);
      if (this.filter === 'empty') return total > 0 && avail === 0;
      if (this.filter === 'low') return total > 0 && avail > 0 && avail / total < 0.1;
      return true;
    });
  }
  totals() {
    let totalProducts = this.rows.length;
    let totalAvailable = 0;
    let totalClaimed = 0;
    let lowCount = 0;
    let emptyCount = 0;
    for (const p of this.rows) {
      var _p$pool_total2, _p$pool_available2;
      const t = Number((_p$pool_total2 = p.pool_total) != null ? _p$pool_total2 : 0);
      const a = Number((_p$pool_available2 = p.pool_available) != null ? _p$pool_available2 : 0);
      const c = Math.max(0, t - a);
      totalAvailable += a;
      totalClaimed += c;
      if (t > 0 && a === 0) emptyCount++;else if (t > 0 && a / t < 0.1) lowCount++;
    }
    return {
      totalProducts,
      totalAvailable,
      totalClaimed,
      lowCount,
      emptyCount
    };
  }
  view() {
    if (this.managingId !== null) {
      var _product$name;
      const product = this.rows.find(p => p.id === this.managingId);
      return m(_PoolDetailView__WEBPACK_IMPORTED_MODULE_6__["default"], {
        productId: this.managingId,
        productName: (_product$name = product == null ? void 0 : product.name) != null ? _product$name : '',
        onBack: () => {
          this.managingId = null;
          this.load();
        }
      });
    }
    const stats = this.totals();
    const rows = this.filteredRows();
    return m('[', null, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("div", null, m("h2", null, m("i", {
      className: "fas fa-ticket-alt"
    }), " ", this.t('title') || 'Controle de Pool'), m("p", {
      className: "helpText",
      style: {
        margin: '4px 0 0'
      }
    }, this.t('subtitle') || 'Gerencie estoque de arquivos únicos por comprador (ingressos, códigos, chaves serial).')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m("select", {
      className: "FormControl",
      value: this.filter,
      onchange: e => {
        this.filter = e.target.value;
        m.redraw();
      }
    }, m("option", {
      value: "all"
    }, this.t('filter_all') || 'Todos'), m("option", {
      value: "low"
    }, this.t('filter_low') || 'Estoque baixo'), m("option", {
      value: "empty"
    }, this.t('filter_empty') || 'Esgotados')), m("input", {
      className: "FormControl",
      placeholder: this.t('search_placeholder') || 'Buscar produto...',
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    }))), m("div", {
      className: "MpAdmin-poolOverview"
    }, m("div", {
      className: "MpAdmin-poolOverviewCard"
    }, m("span", {
      className: "label"
    }, this.t('overview_products') || 'Produtos com pool'), m("strong", null, stats.totalProducts)), m("div", {
      className: "MpAdmin-poolOverviewCard"
    }, m("span", {
      className: "label"
    }, this.t('overview_available') || 'Disponíveis'), m("strong", {
      style: {
        color: 'var(--mp-success)'
      }
    }, stats.totalAvailable)), m("div", {
      className: "MpAdmin-poolOverviewCard"
    }, m("span", {
      className: "label"
    }, this.t('overview_claimed') || 'Entregues'), m("strong", null, stats.totalClaimed)), m("div", {
      className: 'MpAdmin-poolOverviewCard ' + (stats.lowCount > 0 ? 'is-warning' : '')
    }, m("span", {
      className: "label"
    }, this.t('overview_low') || 'Estoque baixo'), m("strong", {
      style: {
        color: stats.lowCount > 0 ? 'var(--mp-warning)' : 'var(--mp-text)'
      }
    }, stats.lowCount)), m("div", {
      className: 'MpAdmin-poolOverviewCard ' + (stats.emptyCount > 0 ? 'is-danger' : '')
    }, m("span", {
      className: "label"
    }, this.t('overview_empty') || 'Esgotados'), m("strong", {
      style: {
        color: stats.emptyCount > 0 ? 'var(--mp-danger)' : 'var(--mp-text)'
      }
    }, stats.emptyCount))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.error ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fa-exclamation-triangle",
      title: this.t('load_error_title') || 'Falha ao carregar',
      description: this.t('load_error_hint') || 'Não foi possível buscar os produtos com pool.',
      cta: {
        label: this.t('retry') || 'Tentar novamente',
        icon: 'fa-sync-alt',
        onclick: () => this.load()
      }
    }) : rows.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_3__["default"], {
      icon: "fa-ticket-alt",
      title: this.t('empty_title') || 'Nenhum pool por aqui',
      description: this.t('empty_hint') || 'Crie um produto digital, ative o toggle "1 arquivo por comprador" e suba os arquivos do pool.'
    }) : m("table", {
      className: "MarketplaceAdmin-table MpAdmin-poolListTable"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_product') || 'Produto'), m("th", null, this.t('col_stock') || 'Estoque'), m("th", {
      style: {
        width: '32%'
      }
    }, this.t('col_progress') || 'Progresso'), m("th", null, this.t('col_status') || 'Status'), m("th", null))), m("tbody", null, rows.map(p => this.renderRow(p)))));
  }
  renderRow(p) {
    var _p$pool_total3, _p$pool_available3;
    const total = Number((_p$pool_total3 = p.pool_total) != null ? _p$pool_total3 : 0);
    const avail = Number((_p$pool_available3 = p.pool_available) != null ? _p$pool_available3 : 0);
    const claimed = Math.max(0, total - avail);
    const ratio = total > 0 ? claimed / total : 0;
    const empty = total > 0 && avail === 0;
    const low = total > 0 && !empty && avail / total < 0.1;
    let statusBadge;
    if (total === 0) {
      statusBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--disabled"
      }, this.t('status_no_files') || 'Sem arquivos');
    } else if (empty) {
      statusBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--failed"
      }, m("i", {
        className: "fas fa-exclamation-circle"
      }), " ", this.t('status_empty') || 'Esgotado');
    } else if (low) {
      statusBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--past_due"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), " ", this.t('status_low') || 'Estoque baixo');
    } else {
      statusBadge = m("span", {
        className: "MarketplaceBadge MarketplaceBadge--paid"
      }, m("i", {
        className: "fas fa-check-circle"
      }), " ", this.t('status_ok') || 'OK');
    }
    return m("tr", {
      key: p.id,
      className: 'MpAdmin-poolRow ' + (empty ? 'is-empty' : low ? 'is-low' : '')
    }, m("td", null, m("div", {
      className: "MpAdmin-poolRowProduct"
    }, p.image ? m("img", {
      src: "/assets/marketplace/".concat(p.image),
      alt: ""
    }) : m("span", {
      className: "MpAdmin-poolRowProduct-placeholder"
    }, m("i", {
      className: "fas fa-image"
    })), m("div", null, m("strong", null, p.name), p.package_name && m("small", null, m("code", null, p.package_name))))), m("td", null, m("span", {
      className: "MpAdmin-poolStockNum"
    }, m("strong", null, avail), m("small", null, " / ", total))), m("td", null, m("div", {
      className: "MpAdmin-poolProgress"
    }, m("div", {
      className: 'bar ' + (empty ? 'is-full' : low ? 'is-warn' : ''),
      style: {
        width: "".concat(Math.round(ratio * 100), "%")
      }
    })), m("small", {
      style: {
        color: 'var(--mp-muted)',
        fontSize: 11
      }
    }, claimed, " ", this.t('progress_claimed') || 'entregues', " \xB7 ", avail, " ", this.t('progress_left') || 'restantes')), m("td", null, statusBadge), m("td", null, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      icon: "fas fa-cog",
      onclick: () => {
        this.managingId = p.id;
      }
    }, this.t('manage') || 'Gerenciar')));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/PoolView', PoolView);

/***/ },

/***/ "./src/admin/components/views/ProductFilesView.tsx"
/*!*********************************************************!*\
  !*** ./src/admin/components/views/ProductFilesView.tsx ***!
  \*********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductFilesView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");







/**
 * Página dedicada de arquivos e controle de versão de um produto.
 * Junta upload, lista de versões, edição inline, remoção e "tornar atual"
 * em UMA única interface — resolve o problema de ter isso espalhado em
 * abas do modal de produto.
 */
class ProductFilesView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "product", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "versions", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    // Formulário de novo upload
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "newVersion", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "newChangelog", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "newDownloadLimit", 5);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "newFile", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "uploading", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "uploadStage", 'idle');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "uploadProgress", 0);
    // 0-100
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "lastProcessing", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "dragOver", false);
    // Edição inline
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "editingVersion", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "editingChangelog", '');
    // GitHub
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubConnected", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubRepos", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubRepo", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "webhookSecret", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "webhookUrl", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "webhookInstalled", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "installingWebhook", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "rotatingWebhook", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "githubLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "savingRepo", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "syncing", false);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    this.load();
  }
  hasGithubRepo() {
    return !!(this.githubRepo && this.githubRepo.trim());
  }
  isComposer() {
    return !!(this.product && this.product.package_name);
  }
  async loadGithub() {
    this.githubLoaded = true;
    try {
      var _st$data;
      const st = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/github/status');
      this.githubConnected = !!(st != null && (_st$data = st.data) != null && _st$data.connected);
      this.loadProductWebhook();
      if (this.githubConnected) {
        var _r$data;
        const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/github/repos');
        this.githubRepos = ((_r$data = r.data) != null ? _r$data : []).map(x => x.full_name).filter(Boolean);
      }
    } catch (_unused) {
      this.githubConnected = false;
    }
    m.redraw();
  }
  async loadProductWebhook() {
    try {
      var _w$data, _w$data2, _w$data3;
      const w = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/products/".concat(this.attrs.productId, "/webhook"));
      this.webhookSecret = (w == null || (_w$data = w.data) == null ? void 0 : _w$data.secret) || '';
      this.webhookUrl = (w == null || (_w$data2 = w.data) == null ? void 0 : _w$data2.payload_url) || '';
      this.webhookInstalled = !!(w != null && (_w$data3 = w.data) != null && _w$data3.installed);
    } catch (_unused2) {
      this.webhookSecret = '';
    }
    m.redraw();
  }
  async installProductWebhook(silent) {
    if (silent === void 0) {
      silent = false;
    }
    if (this.installingWebhook) return;
    this.installingWebhook = true;
    m.redraw();
    try {
      var _r$data2, _r$data3;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/products/".concat(this.attrs.productId, "/webhook/install"));
      this.webhookInstalled = !!(r != null && (_r$data2 = r.data) != null && _r$data2.installed);
      if (r != null && (_r$data3 = r.data) != null && _r$data3.installed) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'success'
        }, this.t('webhook_install_ok') || 'Webhook instalado no repositório.');
      } else if (!silent) {
        var _r$data4;
        const err = r == null || (_r$data4 = r.data) == null ? void 0 : _r$data4.error;
        const key = err === 'not_connected' ? 'webhook_install_not_connected' : 'webhook_install_failed';
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'error'
        }, this.t(key) || 'Não foi possível instalar o webhook automaticamente. Configure manualmente abaixo.');
      }
    } catch (_unused3) {
      if (!silent) flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('webhook_install_failed') || 'Não foi possível instalar o webhook.');
    } finally {
      this.installingWebhook = false;
      m.redraw();
    }
  }
  async rotateProductWebhook() {
    if (this.rotatingWebhook) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('webhook_rotate') || 'Rotacionar secret',
      message: this.t('webhook_rotate_confirm') || 'Gerar um novo secret para este repositório? O webhook já configurado no GitHub precisará ser atualizado com o novo secret.',
      danger: true
    });
    if (!ok) return;
    this.rotatingWebhook = true;
    m.redraw();
    try {
      var _r$data5;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/products/".concat(this.attrs.productId, "/webhook/rotate"));
      this.webhookSecret = (r == null || (_r$data5 = r.data) == null ? void 0 : _r$data5.secret) || this.webhookSecret;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('webhook_rotated') || 'Secret rotacionado.');
    } catch (_unused4) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('webhook_rotate_failed') || 'Não foi possível rotacionar.');
    } finally {
      this.rotatingWebhook = false;
      m.redraw();
    }
  }
  async saveRepo(repo) {
    this.githubRepo = repo;
    this.savingRepo = true;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(this.attrs.productId), {
        github_repo: repo || null
      });
      if (this.product) this.product.github_repo = repo || null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('github_repo_saved'));
      // Vinculou um repo → tenta instalar o webhook automaticamente (best-effort;
      // se falhar por falta de conexão/permissão, o modo manual fica disponível).
      if (repo) await this.installProductWebhook(true);
      this.loadProductWebhook();
    } catch (_unused5) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    } finally {
      this.savingRepo = false;
      m.redraw();
    }
  }
  async unlinkRepo() {
    if (this.savingRepo) return;
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('github_unlink') || 'Desvincular',
      message: this.t('github_unlink_confirm') || 'Desvincular o repositório? As versões já importadas continuam disponíveis; você pode vincular outro repositório depois.',
      danger: true
    });
    if (!ok) return;
    await this.saveRepo('');
  }
  async syncReleases(force) {
    if (force === void 0) {
      force = false;
    }
    if (this.syncing || !this.hasGithubRepo()) return;
    if (force && !confirm(this.t('github_force_confirm'))) return;
    this.syncing = true;
    m.redraw();
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(this.attrs.productId), {
        github_repo: this.githubRepo
      });
      // O import roda INLINE com teto por chamada (anti-timeout). Se o backend
      // sinalizar `truncated`, repete em lotes rápidos até concluir — assim um
      // primeiro sync grande termina sem depender de worker de fila.
      for (let i = 0; i < 20; i++) {
        var _r$data6;
        const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('POST', "/marketplace/admin/products/".concat(this.attrs.productId, "/github/import"), {
          force
        });
        if (!(r != null && (_r$data6 = r.data) != null && _r$data6.truncated)) break;
      }
      await this.load();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('github_synced'));
    } catch (e) {
      var _e$response;
      const code = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error;
      const key = code === 'not_composer' ? 'github_not_composer' : code === 'no_repo' ? 'github_no_repo' : 'github_sync_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t(key));
    } finally {
      this.syncing = false;
      m.redraw();
    }
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.files.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _p$data, _v$data, _this$product;
      const _await$Promise$all = await Promise.all([(0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', '/marketplace/admin/products?limit=500'), (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('GET', "/marketplace/admin/products/".concat(this.attrs.productId, "/versions"))]),
        _await$Promise$all2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_await$Promise$all, 2),
        p = _await$Promise$all2[0],
        v = _await$Promise$all2[1];
      this.product = ((_p$data = p.data) != null ? _p$data : []).find(x => x.id === this.attrs.productId);
      this.versions = (_v$data = v.data) != null ? _v$data : [];
      this.githubRepo = ((_this$product = this.product) == null ? void 0 : _this$product.github_repo) || '';
      if (!this.githubLoaded && this.isComposer()) this.loadGithub();
      // Pré-preenche próxima versão se vazio
      if (!this.newVersion && this.versions.length > 0) {
        this.newVersion = this.suggestNextVersion(this.versions[0].version);
      }
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /** Incrementa o patch (1.2.3 → 1.2.4) como sugestão. */
  suggestNextVersion(current) {
    const parts = current.split('.');
    if (parts.length === 3) {
      const patch = parseInt(parts[2], 10);
      if (!isNaN(patch)) return "".concat(parts[0], ".").concat(parts[1], ".").concat(patch + 1);
    }
    return '';
  }
  formatSize(bytes) {
    if (!bytes) return '-';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }
  async uploadNew() {
    if (this.uploading || !this.newFile) return;
    if (!this.newVersion.trim()) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('version_required'));
      return;
    }
    this.uploading = true;
    this.uploadStage = 'uploading';
    this.uploadProgress = 0;
    m.redraw();
    try {
      var _json$data$processing, _json$data;
      const fd = new FormData();
      fd.append('file', this.newFile);
      fd.append('version', this.newVersion.trim());
      fd.append('changelog', this.newChangelog);
      fd.append('download_limit', String(this.newDownloadLimit));

      // XMLHttpRequest pra ter onprogress real (fetch ainda não tem
      // streaming progress estável em todos browsers). Quando bytes
      // terminam de subir, mudamos pro stage "processing" — server vai
      // processar (extrair, injetar licença, ofuscar, recompactar).
      const json = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(this.attrs.productId, "/file"));
        xhr.withCredentials = true;
        xhr.setRequestHeader('X-CSRF-Token', (flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().session).csrfToken);
        xhr.upload.onprogress = e => {
          if (e.lengthComputable) {
            this.uploadProgress = Math.round(e.loaded / e.total * 100);
            m.redraw();
          }
        };
        xhr.upload.onload = () => {
          // Bytes 100% no servidor — agora ele está processando
          this.uploadStage = 'processing';
          this.uploadProgress = 100;
          m.redraw();
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              resolve(JSON.parse(xhr.responseText || '{}'));
            } catch (_unused6) {
              reject(new Error('invalid_response'));
            }
          } else {
            reject(new Error(xhr.responseText || 'upload_failed_' + xhr.status));
          }
        };
        xhr.onerror = () => reject(new Error('network_error'));
        xhr.onabort = () => reject(new Error('aborted'));
        xhr.send(fd);
      });
      this.uploadStage = 'done';
      const proc = (_json$data$processing = json == null || (_json$data = json.data) == null ? void 0 : _json$data.processing) != null ? _json$data$processing : null;
      this.lastProcessing = proc;

      // Mensagem rica mostrando o que o post-processor fez
      let msg = this.t('uploaded') || 'enviado';
      if (proc) {
        const parts = [];
        if (proc.license_injected) parts.push(this.t('license_injected') || 'licença injetada');
        if (proc.obfuscated_count) parts.push(this.t('obfuscated_n', {
          n: proc.obfuscated_count
        }) || "".concat(proc.obfuscated_count, " PHP ofuscados"));
        if (proc.normalized) parts.push(this.t('paths_normalized') || 'paths normalizados');
        if (parts.length) msg = msg + ' - ' + parts.join(', ');
      }
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, msg);
      this.newVersion = '';
      this.newChangelog = '';
      this.newFile = null;
      await this.load();
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('upload_error') + ': ' + ((e == null ? void 0 : e.message) || ''));
    } finally {
      this.uploading = false;
      this.uploadStage = 'idle';
      this.uploadProgress = 0;
      m.redraw();
    }
  }
  async makeCurrent(v) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('confirm_make_current_title') || 'Definir versão atual',
      message: this.t('confirm_make_current', {
        version: v.version
      }),
      confirmLabel: this.t('set_current_action') || 'Definir'
    });
    if (!ok) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(this.attrs.productId, "/versions/").concat(encodeURIComponent(v.version)), {
        make_current: true
      });
      await this.load();
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('set_current'));
    } catch (_unused7) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    }
  }
  startEdit(v) {
    this.editingVersion = v.version;
    this.editingChangelog = v.changelog || '';
  }
  async saveEdit(v) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('PATCH', "/marketplace/admin/products/".concat(this.attrs.productId, "/versions/").concat(encodeURIComponent(v.version)), {
        changelog: this.editingChangelog
      });
      v.changelog = this.editingChangelog;
      this.editingVersion = null;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
    } catch (_unused8) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    }
    m.redraw();
  }
  async deleteVersion(v) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('confirm_delete_title') || 'Excluir versão',
      message: this.t('confirm_delete', {
        version: v.version
      }),
      confirmLabel: this.t('confirm_delete_action') || 'Excluir',
      danger: true
    });
    if (!ok) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(this.attrs.productId, "/versions/").concat(encodeURIComponent(v.version)));
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('deleted'));
      await this.load();
    } catch (_unused9) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    }
  }

  /**
   * Baixa o ZIP da versão. Dois modos:
   *  - `obfuscated=false` (default): ZIP ORIGINAL do disco, sem injeção
   *    de license_key e sem obfuscação. Útil pra backup e inspeção.
   *  - `obfuscated=true`: ZIP com `.marketplace/license.php` injetado
   *    e ofuscado (mesmo pipeline do download de cliente, mas com chave
   *    demo). Útil pra inspecionar o que o cliente realmente recebe.
   *
   * Endpoint admin valida `isAdmin()`, faz rate-limit (30/5min por admin)
   * e loga cada download (variante incluída) para auditoria.
   *
   * Como o endpoint exige session cookie do Flarum admin, abrimos a URL
   * no browser — ele envia o cookie automático e dispara o download.
   */
  downloadVersion(v, obfuscated) {
    if (obfuscated === void 0) {
      obfuscated = false;
    }
    const params = obfuscated ? '?obfuscated=1' : '';
    const url = flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().forum.attribute('apiUrl') + "/marketplace/admin/products/".concat(this.attrs.productId, "/versions/").concat(encodeURIComponent(v.version), "/download") + params;
    const win = window.open(url, '_blank');
    if (!win) window.location.href = url;
  }
  async deleteAllFiles() {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_6__.confirmAsync)({
      title: this.t('confirm_delete_all_title') || 'Excluir todos os arquivos',
      message: this.t('confirm_delete_all'),
      confirmLabel: this.t('confirm_delete_action') || 'Excluir tudo',
      danger: true
    });
    if (!ok) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_5__.api)('DELETE', "/marketplace/admin/products/".concat(this.attrs.productId, "/file?all=1"));
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, this.t('all_deleted'));
      await this.load();
    } catch (_unused0) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, this.t('error'));
    }
  }
  renderProgress() {
    const stages = [['uploading', 'fa-cloud-upload-alt', this.t('stage_uploading') || 'Enviando arquivo'], ['processing', 'fa-cogs', this.t('stage_processing') || 'Analisando ZIP & injetando licença'], ['done', 'fa-check-circle', this.t('stage_done') || 'Concluído']];
    const currentIdx = stages.findIndex(_ref => {
      let _ref2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref, 1),
        s = _ref2[0];
      return s === this.uploadStage;
    });
    return m("div", {
      className: "MpUploadProgress"
    }, m("ol", {
      className: "MpUploadProgress-stages"
    }, stages.map((_ref3, idx) => {
      let _ref4 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_ref3, 3),
        stage = _ref4[0],
        icon = _ref4[1],
        label = _ref4[2];
      const state = idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : 'pending';
      return m("li", {
        key: stage,
        className: 'MpUploadProgress-stage is-' + state
      }, m("span", {
        className: "MpUploadProgress-icon"
      }, m("i", {
        className: 'fas ' + (state === 'active' && stage !== 'done' ? 'fa-circle-notch fa-spin' : icon)
      })), m("span", {
        className: "MpUploadProgress-label"
      }, label));
    })), this.uploadStage === 'uploading' && m("div", {
      className: "MpUploadProgress-bar"
    }, m("span", {
      style: {
        width: this.uploadProgress + '%'
      }
    }), m("small", null, this.uploadProgress, "%")), this.uploadStage === 'processing' && m("small", {
      className: "MpUploadProgress-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), ' ', this.t('processing_hint') || 'Extraindo arquivos, normalizando paths, injetando validador de licença e ofuscando código PHP. Pode levar alguns segundos em ZIPs maiores.'));
  }
  view() {
    if (this.loading) return m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    });
    if (!this.product) {
      return m("div", {
        className: "MpEmpty"
      }, m("i", {
        className: "fas fa-exclamation-triangle"
      }), m("h3", null, this.t('product_not_found')));
    }
    return m("div", {
      className: "MpFiles"
    }, this.attrs.onBack && m("button", {
      type: "button",
      className: "MpFiles-back",
      onclick: () => {
        var _this$attrs$onBack, _this$attrs;
        return (_this$attrs$onBack = (_this$attrs = this.attrs).onBack) == null ? void 0 : _this$attrs$onBack.call(_this$attrs);
      }
    }, m("i", {
      className: "fas fa-arrow-left"
    }), " ", this.t('back') || 'Voltar'), m("div", {
      className: "MpFiles-head"
    }, m("div", null, m("h2", null, this.t('title')), m("p", {
      className: "MpFiles-subtitle"
    }, this.product.name, this.product.package_name && m('[', null, ' ', m("span", {
      className: "MpFiles-sep"
    }, "\xB7"), " ", m("code", null, this.product.package_name)))), this.versions.length > 0 && m("button", {
      type: "button",
      className: "MpFiles-dangerLink",
      onclick: () => this.deleteAllFiles()
    }, m("i", {
      className: "fas fa-trash"
    }), " ", this.t('delete_all'))), this.isComposer() && this.renderGithubPanel(), this.hasGithubRepo() ? this.renderGithubManaged() : this.renderUploadForm(), this.renderVersionsTable());
  }
  renderGithubPanel() {
    return m("section", {
      className: "MpCard MpFiles-githubCard"
    }, m("header", {
      className: "MpCard-head"
    }, m("h3", null, m("i", {
      className: "fab fa-github"
    }), " ", this.t('github_title') || 'GitHub'), m("p", null, this.t('github_hint') || 'Importe as releases direto do GitHub - substitui o upload manual e poupa armazenamento.')), m("div", {
      className: "MpCard-body"
    }, !this.githubConnected ? m("div", {
      className: "MarketplaceAdmin-note MarketplaceAdmin-note--warn"
    }, m("i", {
      className: "fas fa-exclamation-triangle"
    }), m("span", null, this.t('github_not_connected') || 'Conecte sua conta GitHub em Configurações → GitHub para escolher um repositório.')) : this.hasGithubRepo() ? m("div", {
      className: "Form-group"
    }, m("label", null, this.t('github_repo_field') || 'Repositório vinculado'), m("p", {
      className: "helpText"
    }, m("i", {
      className: "fab fa-github"
    }), " ", this.t('github_linked_to') || 'Vinculado a', " ", m("code", null, this.githubRepo)), m("div", {
      className: "MarketplaceAdmin-uploadRow"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      icon: "fas fa-sync-alt",
      loading: this.syncing,
      onclick: () => this.syncReleases(false)
    }, this.t('github_sync') || 'Sincronizar releases'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      icon: "fas fa-rotate",
      disabled: this.syncing,
      onclick: () => this.syncReleases(true),
      title: this.t('github_force_help')
    }, this.t('github_force') || 'Forçar reimportação'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button",
      icon: "fas fa-link-slash",
      loading: this.savingRepo,
      onclick: () => this.unlinkRepo()
    }, this.t('github_unlink') || 'Desvincular')), this.webhookSecret ? this.renderWebhookHint() : null) : m("div", {
      className: "Form-group"
    }, m("label", null, this.t('github_repo_field') || 'Repositório vinculado'), m("div", {
      className: "MarketplaceAdmin-uploadRow"
    }, m("select", {
      className: "FormControl",
      value: this.githubRepo,
      disabled: this.savingRepo,
      onchange: e => this.saveRepo(e.target.value)
    }, [m("option", {
      key: "__static",
      value: ""
    }, this.t('github_repo_choose') || '- selecione -'), ...this.githubRepos.map(r => m("option", {
      key: r,
      value: r
    }, r))])))));
  }
  renderWebhookHint() {
    if (this.webhookInstalled) {
      return m("div", {
        className: "MpFiles-webhookHint helpText"
      }, m("p", null, m("i", {
        className: "fas fa-circle-check"
      }), ' ', this.t('webhook_installed') || 'Webhook instalado automaticamente neste repositório. Releases importam na hora.', ' ', m("button", {
        type: "button",
        className: "MpAdminBtn MpAdminBtn--text",
        disabled: this.rotatingWebhook,
        onclick: () => this.rotateProductWebhook()
      }, m("i", {
        className: "fas fa-rotate"
      }), " ", this.t('webhook_rotate') || 'Rotacionar secret'), ' ', m("button", {
        type: "button",
        className: "MpAdminBtn MpAdminBtn--text",
        disabled: this.installingWebhook,
        onclick: () => this.installProductWebhook()
      }, m("i", {
        className: "fas fa-plug"
      }), " ", this.t('webhook_reinstall') || 'Reinstalar')));
    }
    return m("div", {
      className: "MpFiles-webhookHint helpText"
    }, m("p", null, this.t('webhook_hint') || 'Instale o webhook neste repositório para importar a release no instante em que for publicada, sem esperar o sync.'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plug",
      loading: this.installingWebhook,
      onclick: () => this.installProductWebhook()
    }, this.t('webhook_install') || 'Instalar webhook automaticamente'), m("details", {
      className: "MpFiles-webhookManual"
    }, m("summary", null, this.t('webhook_manual') || 'Ou configurar manualmente'), m("p", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.settings.github_webhook_url_label'), ": ", m("code", null, this.webhookUrl)), m("p", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.settings.github_webhook_secret_label'), ": ", m("code", null, this.webhookSecret), ' ', m("button", {
      type: "button",
      className: "MpAdminBtn MpAdminBtn--text",
      disabled: this.rotatingWebhook,
      onclick: () => this.rotateProductWebhook()
    }, m("i", {
      className: "fas fa-rotate"
    }), " ", this.t('webhook_rotate') || 'Rotacionar')), m("p", null, this.t('webhook_setup') || 'No GitHub do repositório: Settings → Webhooks → Add webhook. Content type: application/json, evento "Releases".')));
  }
  renderGithubManaged() {
    return m("section", {
      className: "MpCard"
    }, m("div", {
      className: "MpCard-body"
    }, m("div", {
      className: "MarketplaceAdmin-note"
    }, m("i", {
      className: "fab fa-github"
    }), m("span", null, this.t('github_replaces_local') || 'As versões deste produto vêm do GitHub. O upload manual fica desativado para poupar armazenamento - use "Sincronizar releases" acima.'))));
  }
  renderUploadForm() {
    return m("section", {
      className: "MpCard MpFiles-uploadCard"
    }, m("header", {
      className: "MpCard-head"
    }, m("h3", null, this.t('upload_new_version')), m("p", null, this.t('upload_hint'))), m("div", {
      className: "MpCard-body"
    }, m("div", {
      className: "MpFiles-formGrid"
    }, m("div", {
      className: "Form-group"
    }, m("label", null, this.t('version'), " ", m("span", {
      className: "MpFiles-req"
    }, "*")), m("input", {
      className: "FormControl",
      placeholder: "1.0.0",
      value: this.newVersion,
      oninput: e => this.newVersion = e.target.value
    }), m("small", {
      className: "helpText"
    }, this.t('version_hint'))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('download_limit')), m("input", {
      className: "FormControl",
      type: "number",
      min: "0",
      value: this.newDownloadLimit,
      oninput: e => this.newDownloadLimit = Number(e.target.value)
    }), m("small", {
      className: "helpText"
    }, this.t('download_limit_hint')))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('changelog')), m("textarea", {
      className: "FormControl MpFiles-changelog",
      rows: "3",
      placeholder: this.t('changelog_placeholder'),
      value: this.newChangelog,
      oninput: e => this.newChangelog = e.target.value
    })), m("div", {
      className: 'MpFiles-drop ' + (this.dragOver ? 'is-dragover ' : '') + (this.newFile ? 'has-file' : ''),
      ondragover: e => {
        e.preventDefault();
        this.dragOver = true;
      },
      ondragleave: () => this.dragOver = false,
      ondrop: e => {
        var _e$dataTransfer;
        e.preventDefault();
        this.dragOver = false;
        const f = (_e$dataTransfer = e.dataTransfer) == null || (_e$dataTransfer = _e$dataTransfer.files) == null ? void 0 : _e$dataTransfer[0];
        if (f) this.newFile = f;
      }
    }, m("input", {
      type: "file",
      accept: ".zip,application/zip",
      onchange: e => {
        var _files$, _files;
        return this.newFile = (_files$ = (_files = e.target.files) == null ? void 0 : _files[0]) != null ? _files$ : null;
      }
    }), this.newFile ? m("div", {
      className: "MpFiles-drop-file"
    }, m("div", {
      className: "MpFiles-drop-icon"
    }, m("i", {
      className: "fas fa-file-archive"
    })), m("div", {
      className: "MpFiles-drop-meta"
    }, m("strong", null, this.newFile.name), m("small", null, this.formatSize(this.newFile.size))), m("button", {
      type: "button",
      className: "MpFiles-drop-remove",
      title: this.t('clear'),
      onclick: e => {
        e.stopPropagation();
        this.newFile = null;
        m.redraw();
      }
    }, m("i", {
      className: "fas fa-times"
    }))) : m("div", {
      className: "MpFiles-drop-empty"
    }, m("div", {
      className: "MpFiles-drop-icon"
    }, m("i", {
      className: "fas fa-cloud-upload-alt"
    })), m("div", {
      className: "MpFiles-drop-text"
    }, m("strong", null, this.t('drop_or_click') || 'Arraste um ZIP ou', " ", m("u", null, this.t('choose_file') || 'escolha um arquivo')), m("small", null, this.t('file_hint') || 'ZIP contendo composer.json na raiz')))), this.uploading && this.renderProgress()), m("footer", {
      className: "MpCard-foot"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_4___default()), {
      className: "Button Button--primary",
      loading: this.uploading,
      disabled: !this.newFile || !this.newVersion.trim(),
      onclick: () => this.uploadNew()
    }, m("i", {
      className: "fas fa-upload"
    }), " ", this.t('upload_button') || 'Publicar versão')));
  }
  renderVersionsTable() {
    return m("section", {
      className: "MpCard MpFiles-versionsCard"
    }, m("header", {
      className: "MpCard-head"
    }, m("h3", null, this.t('all_versions') || 'Versões publicadas', m("span", {
      className: "MpFiles-count"
    }, this.versions.length))), this.versions.length === 0 ? m("div", {
      className: "MpEmpty",
      style: {
        margin: 0,
        border: 'none'
      }
    }, m("i", {
      className: "fas fa-code-branch"
    }), m("h3", null, this.t('no_versions') || 'Nenhuma versão publicada'), m("p", null, this.t('no_versions_hint') || 'Faça upload do primeiro ZIP acima para começar.')) : m("table", {
      className: "MarketplaceAdmin-table MpFiles-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('version') || 'Versão'), m("th", null, this.t('released') || 'Lançamento'), m("th", null, this.t('file') || 'Arquivo'), m("th", {
      class: "is-wrap"
    }, this.t('changelog') || 'Changelog'), m("th", {
      class: "MpFiles-actionsCol"
    }))), m("tbody", null, this.versions.map(v => m("tr", {
      key: v.id,
      className: v.is_current ? 'is-current' : ''
    }, m("td", null, m("span", {
      className: "MpFiles-version"
    }, m("code", null, v.version), v.is_current && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--active"
    }, this.t('current') || 'atual'))), m("td", null, v.released_at ? new Date(v.released_at).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) : '-'), m("td", null, v.file_path ? m("span", {
      className: "MpFiles-fileSize",
      title: v.original_filename || ''
    }, m("i", {
      className: "fas fa-file-archive"
    }), " ", this.formatSize(v.file_size)) : m("span", {
      className: "MarketplaceBadge MarketplaceBadge--warning"
    }, this.t('no_file') || 'sem arquivo')), m("td", {
      class: "is-wrap"
    }, this.editingVersion === v.version ? m("textarea", {
      className: "FormControl",
      rows: "3",
      value: this.editingChangelog,
      oninput: e => this.editingChangelog = e.target.value
    }) : v.changelog ? m("span", {
      className: "MpFiles-changelog-cell",
      title: v.changelog
    }, v.changelog.length > 90 ? v.changelog.substring(0, 90) + '…' : v.changelog) : m("span", {
      className: "MpFiles-empty-cell"
    }, "\u2014")), m("td", {
      class: "MpFiles-actionsCol"
    }, m("div", {
      className: "MpFiles-actions"
    }, this.editingVersion === v.version ? m('[', null, m("button", {
      type: "button",
      className: "MpIconBtn MpIconBtn--success",
      title: this.t('save') || 'Salvar',
      onclick: () => this.saveEdit(v)
    }, m("i", {
      className: "fas fa-check"
    })), m("button", {
      type: "button",
      className: "MpIconBtn",
      title: this.t('cancel') || 'Cancelar',
      onclick: () => {
        this.editingVersion = null;
      }
    }, m("i", {
      className: "fas fa-times"
    }))) : m('[', null, v.file_path && m('[', null, m("button", {
      type: "button",
      className: "MpIconBtn",
      title: this.t('download') || 'Baixar ZIP original',
      onclick: () => this.downloadVersion(v, false)
    }, m("i", {
      className: "fas fa-download"
    })), m("button", {
      type: "button",
      className: "MpIconBtn",
      title: this.t('download_obfuscated') || 'Baixar versão ofuscada (preview do cliente)',
      onclick: () => this.downloadVersion(v, true)
    }, m("i", {
      className: "fas fa-shield-alt"
    }))), !v.is_current && v.file_path && m("button", {
      type: "button",
      className: "MpIconBtn",
      title: this.t('make_current') || 'Tornar versão atual',
      onclick: () => this.makeCurrent(v)
    }, m("i", {
      className: "fas fa-star"
    })), m("button", {
      type: "button",
      className: "MpIconBtn",
      title: this.t('edit') || 'Editar changelog',
      onclick: () => this.startEdit(v)
    }, m("i", {
      className: "fas fa-pen"
    })), m("button", {
      type: "button",
      className: "MpIconBtn MpIconBtn--danger",
      title: this.t('delete') || 'Excluir versão',
      onclick: () => this.deleteVersion(v)
    }, m("i", {
      className: "fas fa-trash"
    }))))))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/ProductFilesView', ProductFilesView);

/***/ },

/***/ "./src/admin/components/views/ProductReportsView.tsx"
/*!***********************************************************!*\
  !*** ./src/admin/components/views/ProductReportsView.tsx ***!
  \***********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductReportsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/LoadingIndicator */ "flarum/common/components/LoadingIndicator");
/* harmony import */ var flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");





const STATUSES = ['pending', 'reviewing', 'resolved', 'dismissed', 'all'];

/**
 * Fila de moderação de denúncias de produto. Filtra por status e decide cada
 * denúncia: em análise, descartar, resolver (mantendo o produto) ou resolver
 * removendo (desativa o produto). Nota do moderador opcional por linha.
 */
class ProductReportsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "rows", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", 'pending');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "notes", {});
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "busy", null);
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.reports.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', "/marketplace/admin/product-reports?status=".concat(this.status));
      this.rows = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.rows = [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async decide(id, status, deactivate) {
    if (deactivate === void 0) {
      deactivate = false;
    }
    this.busy = id;
    m.redraw();
    try {
      var _this$notes$id;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/product-reports/".concat(id), {
        status,
        deactivate_product: deactivate,
        resolution_note: (_this$notes$id = this.notes[id]) != null ? _this$notes$id : ''
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
      await this.load();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_error'));
    } finally {
      this.busy = null;
      m.redraw();
    }
  }
  view() {
    return m("div", {
      className: "MpReports"
    }, m("div", {
      className: "MpReports-header"
    }, m("h2", null, this.t('title')), m("select", {
      className: "FormControl",
      "aria-label": this.t('title'),
      value: this.status,
      onchange: e => {
        this.status = e.target.value;
        this.load();
      }
    }, STATUSES.map(s => m("option", {
      key: s,
      value: s
    }, this.t('status_' + s))))), this.loading ? m((flarum_common_components_LoadingIndicator__WEBPACK_IMPORTED_MODULE_2___default()), null) : this.rows.length === 0 ? m("p", {
      className: "MpReports-empty"
    }, this.t('empty')) : m("div", {
      className: "MpReports-list"
    }, this.rows.map(r => this.renderRow(r))));
  }
  renderRow(r) {
    var _this$notes$r$id;
    const open = r.status === 'pending' || r.status === 'reviewing';
    return m("div", {
      className: "MpReportCard",
      key: r.id
    }, m("div", {
      className: "MpReportCard-head"
    }, m("span", {
      className: 'MpReportCard-status is-' + r.status
    }, this.t('status_' + r.status)), m("strong", null, r.product_name || '#' + r.product_id), !r.product_active && m("span", {
      className: "MpReportCard-inactive"
    }, this.t('product_inactive')), m("span", {
      className: "MpReportCard-reason"
    }, this.t('reason_' + r.reason))), m("div", {
      className: "MpReportCard-meta"
    }, this.t('by', {
      name: r.reporter_username || '?'
    }), " \xB7 ", r.created_at ? new Date(r.created_at).toLocaleString() : ''), r.details && m("p", {
      className: "MpReportCard-details"
    }, r.details), r.resolution_note && m("p", {
      className: "MpReportCard-note"
    }, m("strong", null, this.t('note_label'), ":"), " ", r.resolution_note), open && m("div", {
      className: "MpReportCard-actions"
    }, m("textarea", {
      className: "FormControl MpReportCard-noteInput",
      rows: "2",
      placeholder: this.t('note_placeholder'),
      value: (_this$notes$r$id = this.notes[r.id]) != null ? _this$notes$r$id : '',
      oninput: e => {
        this.notes[r.id] = e.target.value;
      }
    }), m("div", {
      className: "MpReportCard-buttons"
    }, r.status === 'pending' && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--small",
      loading: this.busy === r.id,
      onclick: () => this.decide(r.id, 'reviewing')
    }, this.t('mark_reviewing')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--small",
      loading: this.busy === r.id,
      onclick: () => this.decide(r.id, 'dismissed')
    }, this.t('dismiss')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--small Button--primary",
      loading: this.busy === r.id,
      onclick: () => this.decide(r.id, 'resolved', false)
    }, this.t('resolve_keep')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--small Button--danger",
      loading: this.busy === r.id,
      onclick: () => this.decide(r.id, 'resolved', true)
    }, this.t('resolve_remove')))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/ProductReportsView', ProductReportsView);

/***/ },

/***/ "./src/admin/components/views/ProductsView.tsx"
/*!*****************************************************!*\
  !*** ./src/admin/components/views/ProductsView.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ ProductsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/slicedToArray */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/slicedToArray.js");
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/components/EmptyState */ "./src/common/components/EmptyState.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../../common/components/ConfirmModal */ "./src/common/components/ConfirmModal.tsx");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");
/* harmony import */ var _ProductFormModal__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../ProductFormModal */ "./src/admin/components/ProductFormModal.tsx");
/* harmony import */ var _ProductInvitesModal__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../ProductInvitesModal */ "./src/admin/components/ProductInvitesModal.tsx");
/* harmony import */ var _BatchStockModal__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ../BatchStockModal */ "./src/admin/components/BatchStockModal.tsx");
/* harmony import */ var _ProductFilesView__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./ProductFilesView */ "./src/admin/components/views/ProductFilesView.tsx");
/* harmony import */ var _PoolView__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ./PoolView */ "./src/admin/components/views/PoolView.tsx");
/* harmony import */ var _CategoriesView__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! ./CategoriesView */ "./src/admin/components/views/CategoriesView.tsx");















class ProductsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "products", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "categories", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "error", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "viewingFilesOf", null);
    // Sub-tabs dentro de "Produtos": agrupa Produtos + Pool + Categorias
    // (todos são metadados/extensões de produto — natural ficar junto).
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "subTab", 'products');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_1__["default"])(this, "searchTimer", null);
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    // Aceita 3 caminhos de URL:
    //   - ?tab=products&sub=pool|categories (forma canônica)
    //   - ?tab=pool                          (forma legada — bookmarks antigos)
    //   - ?tab=categories                    (idem)
    const sub = m.route.param('sub');
    const tab = m.route.param('tab');
    if (sub === 'pool' || tab === 'pool') this.subTab = 'pool';else if (sub === 'categories' || tab === 'categories') this.subTab = 'categories';
    // Persistência da subtela "Arquivos e versões" na URL (?files=ID): ao
    // recarregar a página o admin continua no produto correto em vez de voltar
    // para a lista.
    const files = m.route.param('files');
    if (files) this.viewingFilesOf = Number(files);
    if (this.subTab === 'products') this.load();
  }
  openFiles(id) {
    this.viewingFilesOf = id;
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().route('extension', {
      id: 'ramon-marketplace'
    });
    m.route.set(base + '?tab=products&files=' + id, null, {
      replace: true
    });
  }
  closeFiles() {
    this.viewingFilesOf = null;
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().route('extension', {
      id: 'ramon-marketplace'
    });
    m.route.set(base + '?tab=products', null, {
      replace: true
    });
    this.load();
  }
  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      var _p$data, _c$data;
      const _await$Promise$all = await Promise.all([(0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/admin/products' + (this.search ? '?search=' + encodeURIComponent(this.search) : '')), (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('GET', '/marketplace/admin/categories')]),
        _await$Promise$all2 = (0,_babel_runtime_helpers_esm_slicedToArray__WEBPACK_IMPORTED_MODULE_0__["default"])(_await$Promise$all, 2),
        p = _await$Promise$all2[0],
        c = _await$Promise$all2[1];
      this.products = (_p$data = p.data) != null ? _p$data : [];
      this.categories = (_c$data = c.data) != null ? _c$data : [];
    } catch (e) {
      var _e$response;
      this.products = [];
      this.categories = [];
      this.error = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /**
   * Lixeira do produto: abre um diálogo com as DUAS saídas no mesmo lugar —
   * "Desativar" (some da loja, mantém tudo; só quando ainda está ativo) e
   * "Excluir de vez" (apaga a row + plano por cascade + arquiva o Stripe).
   */
  removeProduct(id) {
    const p = this.products.find(x => x.id === id);
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show(_common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_7__["default"], {
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.confirm_delete_title') || 'Excluir produto',
      message: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.confirm_delete'),
      danger: true,
      confirmLabel: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.confirm_delete_action') || 'Excluir',
      secondaryLabel: p != null && p.active ? flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.deactivate_action') || 'Desativar' : undefined,
      onSecondary: p != null && p.active ? () => this.deactivateProduct(id) : undefined,
      onConfirm: () => this.doHardDelete(id)
    });
  }
  async deactivateProduct(id) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('PATCH', "/marketplace/admin/products/".concat(id), {
        active: false
      });
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.deactivated'));
      this.load();
    } catch (_unused) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.toggle_error'));
    }
  }
  async doHardDelete(id) {
    try {
      var _r$data;
      // ?hard=1 = exclusão de verdade (apaga a row + plano vinculado por cascade
      // + arquiva o Stripe). O backend cai para apenas arquivar quando há
      // vendas/assinantes (FK RESTRICT) e devolve hard_deleted=false.
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('DELETE', "/marketplace/admin/products/".concat(id, "?hard=1"));
      if ((r == null || (_r$data = r.data) == null ? void 0 : _r$data.hard_deleted) === false) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'warning'
        }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.archived_instead', {
          fallback: 'Produto tem vendas ou assinantes: foi desativado em vez de excluído (histórico preservado).'
        }));
      } else {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
          type: 'success'
        }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.deleted', {
          fallback: 'Produto excluído.'
        }));
      }
      this.load();
    } catch (e) {
      var _e$response2;
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'delete_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.err_' + code, {
        fallback: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.delete_error', {
          fallback: 'Falha ao remover produto.'
        })
      }));
    }
  }
  openForm(product) {
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show(_ProductFormModal__WEBPACK_IMPORTED_MODULE_9__["default"], {
      product,
      categories: this.categories,
      onSaved: () => this.load()
    });
  }
  async toggleActive(p) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_6__.api)('PATCH', "/marketplace/admin/products/".concat(p.id), {
        active: !p.active
      });
      p.active = !p.active;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.' + (p.active ? 'activated' : 'deactivated')));
      m.redraw();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.toggle_error'));
    }
  }

  /**
   * Coluna "Preço": empilha mensal e anual quando o produto tem ciclo dual
   * (price_yearly preenchido). Caso contrário mostra um valor único com
   * sufixo do ciclo (/mês /ano /Grátis).
   */
  renderPriceCell(p) {
    const isFree = !!p.is_open_source;
    if (isFree) return m("span", {
      className: "MarketplaceAdmin-priceCell"
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.free') || 'Grátis');

    // Dual: mensal + anual em duas linhas, label discreto
    if (p.price_yearly !== null && p.price_yearly !== undefined && Number(p.price_yearly) > 0 && (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly')) {
      return m("div", {
        className: "MarketplaceAdmin-priceCell MarketplaceAdmin-priceCell--dual"
      }, m("div", null, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(p.price)), " ", m("small", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.per_month'))), m("div", null, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(p.price_yearly)), " ", m("small", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.per_year'))));
    }

    // Recorrente sem dual: valor + sufixo do ciclo
    if (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') {
      return m("span", {
        className: "MarketplaceAdmin-priceCell"
      }, m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(p.price)), " ", m("small", null, "/", p.billing_cycle === 'yearly' ? 'ano' : 'mês'));
    }

    // One-time / físico
    return m("span", {
      className: "MarketplaceAdmin-priceCell"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_8__.formatMoney)(p.price));
  }

  /**
   * Coluna "Estoque": físico mostra número, digital regular mostra ∞,
   * pool unique_per_buyer mostra "disponível / total" com cor de alerta
   * quando o pool está crítico (< 10% restante).
   */
  renderStockCell(p) {
    if (p.type === 'physical') return m("span", null, p.stock);
    if (p.unique_per_buyer && p.pool_total !== null && p.pool_total !== undefined) {
      const total = Number(p.pool_total) || 0;
      const avail = Number(p.pool_available) || 0;
      const ratio = total > 0 ? avail / total : 0;
      const critical = total > 0 && ratio < 0.1;
      const empty = total === 0;
      return m("span", {
        className: "MarketplaceAdmin-poolStockCell",
        style: {
          color: empty ? 'var(--mp-danger)' : critical ? 'var(--mp-warning)' : 'var(--mp-text)',
          fontWeight: empty || critical ? 700 : 600
        }
      }, m("strong", null, avail), m("small", {
        style: {
          color: 'var(--mp-muted)',
          marginLeft: 4
        }
      }, "/ ", total));
    }
    return m("span", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, "\u221E");
  }
  switchSubTab(sub) {
    if (this.subTab === sub) return;
    this.subTab = sub;
    const base = flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().route('extension', {
      id: 'ramon-marketplace'
    });
    const url = base + '?tab=products' + (sub !== 'products' ? '&sub=' + sub : '');
    m.route.set(url, null, {
      replace: true
    });
    if (sub === 'products') this.load();
    m.redraw();
  }
  renderSubNav() {
    const t = k => flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.' + k);
    return m("div", {
      className: "MpSubNav"
    }, m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'products' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('products')
    }, m("i", {
      class: "fas fa-box"
    }), " ", t('subnav_products') || 'Produtos'), m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'pool' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('pool')
    }, m("i", {
      class: "fas fa-ticket-alt"
    }), " ", t('subnav_pool') || 'Pool'), m("button", {
      type: "button",
      class: 'MpSubNav-tab ' + (this.subTab === 'categories' ? 'is-active' : ''),
      onclick: () => this.switchSubTab('categories')
    }, m("i", {
      class: "fas fa-tags"
    }), " ", t('subnav_categories') || 'Categorias'));
  }
  view() {
    if (this.viewingFilesOf !== null) {
      return m(_ProductFilesView__WEBPACK_IMPORTED_MODULE_12__["default"], {
        productId: this.viewingFilesOf,
        onBack: () => {
          this.closeFiles();
        }
      });
    }
    if (this.subTab === 'pool') {
      return m('[', null, this.renderSubNav(), m(_PoolView__WEBPACK_IMPORTED_MODULE_13__["default"], {
        page: this.attrs.page
      }));
    }
    if (this.subTab === 'categories') {
      return m('[', null, this.renderSubNav(), m(_CategoriesView__WEBPACK_IMPORTED_MODULE_14__["default"], {
        page: this.attrs.page
      }));
    }
    return m('[', null, this.renderSubNav(), m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.title')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m("input", {
      className: "FormControl",
      placeholder: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.search'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button",
      icon: "fas fa-boxes-stacked",
      onclick: () => flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show(_BatchStockModal__WEBPACK_IMPORTED_MODULE_11__["default"], {
        onSaved: () => this.load()
      })
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.batch_stock_btn')), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--primary",
      icon: "fas fa-plus",
      onclick: () => this.openForm(null)
    }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.new')))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    }) : this.error ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__["default"], {
      icon: "fa-exclamation-triangle",
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.load_error') || 'Falha ao carregar produtos.',
      cta: {
        label: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.retry') || 'Tentar novamente',
        icon: 'fa-sync-alt',
        onclick: () => this.load()
      }
    }) : this.products.length === 0 ? m(_common_components_EmptyState__WEBPACK_IMPORTED_MODULE_4__["default"], {
      icon: "fa-box-open",
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.empty_title') || 'Nenhum produto cadastrado',
      description: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.empty_hint') || 'Cadastre o primeiro produto para começar a vender. Você pode cadastrar produtos físicos, digitais ou serviços.',
      cta: {
        label: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.new') || 'Novo produto',
        icon: 'fa-plus',
        onclick: () => this.openForm(null)
      }
    }) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.name')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.category')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.price')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.stock')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.type')), m("th", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.active')), m("th", null))), m("tbody", null, this.products.map(p => m("tr", {
      key: p.id
    }, m("td", null, p.id), m("td", null, m("div", null, p.name), p.seller_name && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--seller",
      style: {
        marginTop: 4
      },
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.seller_owned') || 'Produto de vendedor'
    }, m("i", {
      className: "fas fa-store"
    }), " ", p.seller_name)), m("td", null, p.category_name), m("td", null, this.renderPriceCell(p)), m("td", null, this.renderStockCell(p)), m("td", null, m("span", {
      className: 'MarketplaceAdmin-typeTag MarketplaceAdmin-typeTag--' + p.type
    }, m("i", {
      className: p.type === 'digital' ? 'fas fa-cloud-download-alt' : p.type === 'service' ? 'fas fa-concierge-bell' : 'fas fa-box'
    }), flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.types.' + p.type)), p.unique_per_buyer && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--pool",
      style: {
        marginLeft: 6
      },
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.pool_hint') || 'Cada compra entrega 1 arquivo único do pool'
    }, m("i", {
      className: "fas fa-ticket-alt"
    }), flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.pool_badge') || 'Pool'), p.visibility === 'private' && m("span", {
      className: "MarketplaceBadge MarketplaceBadge--private",
      style: {
        marginLeft: 6
      },
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.private_hint') || 'Acesso por convite ou grant direto'
    }, m("i", {
      className: "fas fa-lock"
    }), flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.private_badge') || 'Privada')), m("td", null, m("button", {
      type: "button",
      className: 'MarketplaceAdmin-activeToggle MarketplaceAdmin-activeToggle--' + (p.active ? 'on' : 'off'),
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.' + (p.active ? 'click_to_deactivate' : 'click_to_activate')),
      onclick: () => this.toggleActive(p)
    }, m("span", {
      className: "dot"
    }), p.active ? flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.active_yes') : flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.active_no'))), m("td", null, p.type === 'digital' && p.package_name && !p.unique_per_buyer && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--icon",
      icon: "fas fa-folder-open",
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.manage_files'),
      onclick: () => {
        this.openFiles(p.id);
      }
    }), p.type === 'digital' && p.unique_per_buyer && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--icon",
      icon: "fas fa-ticket-alt",
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.manage_pool') || 'Gerenciar pool',
      onclick: () => {
        m.route.set(flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().route('extension', {
          id: 'ramon-marketplace'
        }) + '?tab=pool');
      }
    }), p.visibility === 'private' && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--icon",
      icon: "fas fa-user-plus",
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.manage_invites') || 'Convites e acessos',
      onclick: () => flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().modal.show(_ProductInvitesModal__WEBPACK_IMPORTED_MODULE_10__["default"], {
        product: p
      })
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--icon",
      icon: "fas fa-edit",
      onclick: () => this.openForm(p)
    }), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_5___default()), {
      className: "Button Button--icon",
      icon: "fas fa-trash",
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_2___default().translator.trans('ramon-marketplace.admin.products.delete'),
      onclick: () => this.removeProduct(p.id)
    })))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/ProductsView', ProductsView);

/***/ },

/***/ "./src/admin/components/views/RefundRequestsView.tsx"
/*!***********************************************************!*\
  !*** ./src/admin/components/views/RefundRequestsView.tsx ***!
  \***********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ RefundRequestsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_utils_currency__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/currency */ "./src/common/utils/currency.ts");





class RefundRequestsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "items", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", 'pending');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "pendingCount", 0);
    // Modal state — sem usar Flarum Modal porque é inline no painel admin
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "acting", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "decisionFor", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "response", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "amount", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "triggerStripe", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "revokeLicense", false);
  }
  oninit() {
    this.load();
  }
  async load() {
    var _r$meta;
    this.loading = true;
    m.redraw();
    const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('GET', "/marketplace/admin/refund-requests?status=".concat(this.status));
    this.items = r.data || [];
    this.pendingCount = ((_r$meta = r.meta) == null ? void 0 : _r$meta.pending_count) || 0;
    this.loading = false;
    m.redraw();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.refund_requests.' + k, vars);
  }
  formatDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  }
  startDecision(item) {
    this.decisionFor = item;
    this.response = '';
    this.amount = item.order_total;
    this.triggerStripe = !!item.stripe_refund_id ? false : true;
    this.revokeLicense = !!item.product_name; // default: se tem produto, revoga
    m.redraw();
  }
  cancelDecision() {
    this.decisionFor = null;
    this.response = '';
    m.redraw();
  }
  async decide(action) {
    if (!this.decisionFor) return;
    if (this.response.trim().length < 5) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('response_too_short'));
      return;
    }
    this.acting = this.decisionFor.id;
    m.redraw();
    try {
      const body = {
        action,
        admin_response: this.response.trim()
      };
      if (action === 'approve') {
        body.refund_amount = this.amount;
        body.trigger_stripe = this.triggerStripe;
        body.revoke_license = this.revokeLicense;
      }
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_3__.api)('PATCH', "/marketplace/admin/refund-requests/".concat(this.decisionFor.id), body);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('decided_' + action));
      this.cancelDecision();
      this.load();
    } catch (e) {
      var _e$response, _e$response2;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'decision_error';
      const msg = e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.message;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, msg || this.t('error_' + code) || code);
      this.acting = null;
      m.redraw();
    }
  }
  view() {
    return m("div", {
      className: "MpRefundAdmin"
    }, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, this.t('title'), this.pendingCount > 0 && m("span", {
      className: "MpRefundAdmin-badge"
    }, this.pendingCount)), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m("select", {
      className: "FormControl",
      value: this.status,
      onchange: e => {
        this.status = e.target.value;
        this.load();
      }
    }, m("option", {
      value: "pending"
    }, this.t('filter_pending')), m("option", {
      value: "approved"
    }, this.t('filter_approved')), m("option", {
      value: "denied"
    }, this.t('filter_denied')), m("option", {
      value: "all"
    }, this.t('filter_all'))))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.items.length === 0 ? m("div", {
      className: "MpRefundAdmin-empty"
    }, m("i", {
      className: "fas fa-inbox"
    }), m("p", null, this.t('empty'))) : m("div", {
      className: "MpRefundAdmin-list"
    }, this.items.map(it => this.renderItem(it))), this.decisionFor && this.renderDecisionPanel());
  }
  renderItem(it) {
    return m("div", {
      className: "MpRefundCard MpRefundCard--".concat(it.status),
      key: it.id
    }, m("div", {
      className: "MpRefundCard-head"
    }, m("div", {
      className: "MpRefundCard-headLeft"
    }, m("span", {
      className: "MpChip MpChip--".concat(it.status)
    }, this.t('status_' + it.status)), m("strong", null, "#", it.order_reference), m("span", {
      className: "MpRefundCard-amount"
    }, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(it.order_total))), m("div", {
      className: "MpRefundCard-headRight"
    }, m("small", null, this.formatDate(it.created_at)))), m("div", {
      className: "MpRefundCard-body"
    }, m("div", {
      className: "MpRefundCard-customer"
    }, m("i", {
      className: "fas fa-user"
    }), " ", m("strong", null, it.user_name), m("small", null, it.user_email)), it.product_name && m("div", {
      className: "MpRefundCard-product"
    }, m("i", {
      className: "fas fa-box"
    }), " ", it.product_name, it.product_type && m("span", {
      className: "MpRefundCard-typeChip"
    }, it.product_type)), m("div", {
      className: "MpRefundCard-reason"
    }, m("span", {
      className: "MpRefundCard-label"
    }, this.t('reason')), m("p", null, it.reason)), it.admin_response && m("div", {
      className: "MpRefundCard-response"
    }, m("span", {
      className: "MpRefundCard-label"
    }, this.t('response_from'), " ", it.decided_by_name, " \xB7 ", this.formatDate(it.decided_at)), m("p", null, it.admin_response), it.status === 'approved' && m("div", {
      className: "MpRefundCard-meta"
    }, it.refund_amount !== null && m("span", null, m("i", {
      className: "fas fa-dollar-sign"
    }), " ", (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(it.refund_amount)), it.stripe_refund_id && m("span", null, m("i", {
      className: "fab fa-stripe"
    }), " ", it.stripe_refund_id), it.revoked_license && m("span", null, m("i", {
      className: "fas fa-key"
    }), " ", this.t('license_revoked'))))), it.status === 'pending' && m("div", {
      className: "MpRefundCard-actions"
    }, m("button", {
      type: "button",
      className: "MpBtn MpBtn--outline MpBtn--small",
      onclick: () => this.startDecision(it),
      disabled: this.acting === it.id
    }, m("i", {
      className: "fas fa-gavel"
    }), " ", this.t('decide'))));
  }
  renderDecisionPanel() {
    var _this$amount;
    const it = this.decisionFor;
    return m("div", {
      className: "MpRefundDecision-overlay",
      onclick: () => this.cancelDecision()
    }, m("div", {
      className: "MpRefundDecision",
      onclick: e => e.stopPropagation()
    }, m("header", {
      className: "MpRefundDecision-head"
    }, m("h3", null, this.t('decide_title', {
      ref: it.order_reference
    })), m("button", {
      type: "button",
      className: "MpRefundDecision-close",
      onclick: () => this.cancelDecision()
    }, m("i", {
      className: "fas fa-times"
    }))), m("div", {
      className: "MpRefundDecision-body"
    }, m("div", {
      className: "MpRefundDecision-summary"
    }, m("div", null, m("strong", null, it.user_name), " \xB7 ", it.user_email), m("div", null, this.t('order_total'), ": ", m("strong", null, (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(it.order_total))), it.product_name && m("div", null, this.t('product'), ": ", m("strong", null, it.product_name))), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('customer_reason')), m("blockquote", {
      className: "MpRefundDecision-reason"
    }, it.reason)), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('your_response'), " *"), m("textarea", {
      className: "FormControl",
      rows: "3",
      value: this.response,
      placeholder: this.t('response_placeholder'),
      oninput: e => this.response = e.target.value,
      maxlength: 2000
    })), m("details", {
      className: "MpRefundDecision-advanced",
      open: true
    }, m("summary", null, this.t('approval_options')), m("div", {
      className: "Form-group"
    }, m("label", null, this.t('refund_amount')), m("input", {
      type: "number",
      className: "FormControl",
      step: "0.01",
      min: "0",
      max: it.order_total,
      value: (_this$amount = this.amount) != null ? _this$amount : '',
      oninput: e => this.amount = parseFloat(e.target.value) || 0
    }), m("p", {
      className: "helpText"
    }, this.t('refund_amount_hint', {
      max: (0,_common_utils_currency__WEBPACK_IMPORTED_MODULE_4__.formatMoney)(it.order_total)
    }))), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.triggerStripe,
      onchange: e => this.triggerStripe = e.target.checked
    }), ' ', this.t('trigger_stripe')), m("p", {
      className: "helpText",
      style: {
        marginTop: 4
      }
    }, this.t('trigger_stripe_hint'))), m("div", {
      className: "Form-group"
    }, m("label", {
      className: "MarketplaceToggle"
    }, m("input", {
      type: "checkbox",
      checked: this.revokeLicense,
      onchange: e => this.revokeLicense = e.target.checked
    }), ' ', this.t('revoke_license')), m("p", {
      className: "helpText",
      style: {
        marginTop: 4
      }
    }, this.t('revoke_license_hint'))))), m("footer", {
      className: "MpRefundDecision-foot"
    }, m("button", {
      type: "button",
      className: "MpBtn MpBtn--ghost",
      onclick: () => this.cancelDecision(),
      disabled: this.acting !== null
    }, this.t('cancel')), m("button", {
      type: "button",
      className: "MpBtn MpBtn--outline",
      onclick: () => this.decide('deny'),
      disabled: this.acting !== null
    }, m("i", {
      className: "fas fa-times-circle"
    }), " ", this.t('deny')), m("button", {
      type: "button",
      className: "MpBtn MpBtn--primary",
      onclick: () => this.decide('approve'),
      disabled: this.acting !== null
    }, this.acting !== null ? m("i", {
      className: "fas fa-spinner fa-spin"
    }) : m('[', null, m("i", {
      className: "fas fa-check-circle"
    }), " ", this.t('approve'))))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/RefundRequestsView', RefundRequestsView);

/***/ },

/***/ "./src/admin/components/views/SellerReviewsView.tsx"
/*!**********************************************************!*\
  !*** ./src/admin/components/views/SellerReviewsView.tsx ***!
  \**********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellerReviewsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");



/**
 * Moderação das avaliações de vendedores: aprova/recusa/exclui. Só as aprovadas
 * aparecem na loja. Filtra por pendentes/aprovadas.
 */
class SellerReviewsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "reviews", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", 'pending');
  }
  oninit(vnode) {
    this.attrs = vnode.attrs;
    this.load();
  }
  t(k, fallback) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.seller_reviews.' + k) || fallback;
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/admin/seller-reviews?status=' + this.status);
      this.reviews = (_r$data = r.data) != null ? _r$data : [];
    } catch (_unused) {
      this.reviews = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async setApproved(rev, approved) {
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('PATCH', '/marketplace/admin/seller-reviews/' + rev.id, {
        approved
      });
      await this.load();
    } catch (_unused2) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('action_failed', 'Falha na ação.'));
    }
  }
  async remove(rev) {
    if (!window.confirm(this.t('confirm_delete', 'Excluir esta avaliação?'))) return;
    try {
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('DELETE', '/marketplace/admin/seller-reviews/' + rev.id);
      await this.load();
    } catch (_unused3) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('action_failed', 'Falha na ação.'));
    }
  }
  view() {
    return m("div", {
      className: "MarketplaceAdmin-section MpAdminReviews"
    }, m("div", {
      className: "MarketplaceAdmin-pageHead"
    }, m("div", null, m("h2", null, this.t('title', 'Avaliações de vendedores')), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('hint', 'Aprove ou recuse as avaliações. Só as aprovadas aparecem na loja; podem ser positivas ou negativas.')))), m("div", {
      className: "MpAdminReviews-tabs"
    }, ['pending', 'approved'].map(s => m("button", {
      key: s,
      type: "button",
      className: 'MarketplaceChip ' + (this.status === s ? 'active' : ''),
      onclick: () => {
        if (this.status === s) return;
        this.status = s;
        this.load();
      }
    }, this.t('tab_' + s, s === 'pending' ? 'Pendentes' : 'Aprovadas')))), this.loading ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, "\u2026") : this.reviews.length === 0 ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, this.t('empty', 'Nenhuma avaliação aqui.')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_seller', 'Loja')), m("th", null, this.t('col_author', 'Autor')), m("th", null, this.t('col_rating', 'Nota')), m("th", null, this.t('col_body', 'Comentário')), m("th", null))), m("tbody", null, this.reviews.map(r => {
      var _r$seller, _r$author, _r$author2;
      return m("tr", {
        key: r.id
      }, m("td", null, ((_r$seller = r.seller) == null ? void 0 : _r$seller.store_name) || '-'), m("td", null, ((_r$author = r.author) == null ? void 0 : _r$author.display_name) || ((_r$author2 = r.author) == null ? void 0 : _r$author2.username) || '-'), m("td", null, m("span", {
        className: "MarketplaceStars"
      }, [1, 2, 3, 4, 5].map(n => m("i", {
        key: n,
        className: 'fas fa-star ' + (r.rating >= n ? 'active' : '')
      })))), m("td", null, r.body || m("em", {
        style: {
          color: 'var(--mp-muted)'
        }
      }, "\u2014")), m("td", {
        className: "MarketplaceAdmin-rowActions"
      }, !r.approved ? m("button", {
        type: "button",
        className: "Button Button--primary Button--small",
        onclick: () => this.setApproved(r, true)
      }, m("i", {
        className: "fas fa-check"
      }), " ", this.t('approve', 'Aprovar')) : m("button", {
        type: "button",
        className: "Button Button--small",
        onclick: () => this.setApproved(r, false)
      }, m("i", {
        className: "fas fa-eye-slash"
      }), " ", this.t('unapprove', 'Despublicar')), m("button", {
        type: "button",
        className: "Button Button--small",
        title: this.t('delete', 'Excluir'),
        onclick: () => this.remove(r)
      }, m("i", {
        className: "fas fa-trash"
      }))));
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/SellerReviewsView', SellerReviewsView);

/***/ },

/***/ "./src/admin/components/views/SellersView.tsx"
/*!****************************************************!*\
  !*** ./src/admin/components/views/SellersView.tsx ***!
  \****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SellersView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");





/**
 * Admin de vendedores: aprova/suspende lojas e define o override de comissão.
 * É o portão de qualidade da F0 — a loja nasce `pending` e só fica pública
 * depois que o admin aprova aqui. As contas Stripe (coluna "Conectado")
 * chegam na F1.
 */
class SellersView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "sellers", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "statusFilter", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "savingId", null);
  }
  oninit() {
    this.load();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.sellers.' + k, vars);
  }
  async load() {
    this.loading = true;
    m.redraw();
    try {
      var _r$data;
      const q = this.statusFilter ? '?status=' + this.statusFilter : '';
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/sellers' + q);
      this.sellers = (_r$data = r.data) != null ? _r$data : [];
    } catch (e) {
      this.sellers = [];
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('load_failed'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }
  async patch(s, body) {
    this.savingId = s.id;
    m.redraw();
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('PATCH', "/marketplace/admin/sellers/".concat(s.id), body);
      Object.assign(s, (_r$data2 = r.data) != null ? _r$data2 : {});
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('saved'));
    } catch (e) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('save_failed'));
    } finally {
      this.savingId = null;
      m.redraw();
    }
  }
  saveCommission(s, raw) {
    const trimmed = raw.trim();
    this.patch(s, {
      commission_rate: trimmed === '' ? null : Number(trimmed)
    });
  }
  statusBadge(status) {
    return m("span", {
      className: 'MarketplaceBadge MarketplaceBadge--' + status
    }, this.t('status_' + status));
  }
  rowActions(s) {
    const busy = this.savingId === s.id;
    return m('[', null, s.status !== 'active' && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--primary Button--small",
      loading: busy,
      onclick: () => this.patch(s, {
        status: 'active'
      })
    }, s.status === 'suspended' ? this.t('reactivate') : this.t('approve')), s.status === 'active' && m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
      className: "Button Button--danger Button--small",
      loading: busy,
      onclick: () => this.patch(s, {
        status: 'suspended'
      })
    }, this.t('suspend')));
  }
  view() {
    return m('[', null, m("h2", null, this.t('title')), m("p", {
      className: "MarketplaceAdmin-help"
    }, this.t('intro')), m("div", {
      className: "MarketplaceAdmin-newCategory"
    }, m("select", {
      className: "FormControl",
      value: this.statusFilter,
      onchange: e => {
        this.statusFilter = e.target.value;
        this.load();
      }
    }, m("option", {
      value: ""
    }, this.t('filter_all')), m("option", {
      value: "pending"
    }, this.t('status_pending')), m("option", {
      value: "active"
    }, this.t('status_active')), m("option", {
      value: "suspended"
    }, this.t('status_suspended')))), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_3__["default"], {
      variant: "table",
      rows: 5
    }) : this.sellers.length === 0 ? m("p", {
      className: "MarketplaceAdmin-empty"
    }, this.t('empty')) : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, this.t('col_store')), m("th", null, this.t('col_owner')), m("th", null, this.t('col_products')), m("th", null, this.t('col_connected')), m("th", null, this.t('col_status')), m("th", null, this.t('col_verified')), m("th", null, this.t('col_commission')), m("th", null))), m("tbody", null, this.sellers.map(s => {
      var _s$commission_rate;
      return m("tr", {
        key: s.id
      }, m("td", null, m("strong", null, s.store_name), m("br", null), m("small", {
        className: "MarketplaceAdmin-muted"
      }, "/", s.store_slug)), m("td", null, s.user ? s.user.display_name || s.user.username : '-'), m("td", null, s.products_count), m("td", null, s.connected ? m("span", {
        title: this.t('payouts_' + (s.payouts_enabled ? 'on' : 'off'))
      }, m("i", {
        className: 'fas ' + (s.payouts_enabled ? 'fa-check-circle' : 'fa-clock')
      }), " ", this.t('connected_yes')) : m("span", {
        className: "MarketplaceAdmin-muted"
      }, this.t('connected_no'))), m("td", null, this.statusBadge(s.status)), m("td", null, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_2___default()), {
        className: 'Button Button--small ' + (s.verified ? 'Button--primary' : ''),
        loading: this.savingId === s.id,
        icon: s.verified ? 'fas fa-certificate' : 'far fa-circle',
        onclick: () => this.patch(s, {
          verified: !s.verified
        })
      }, s.verified ? this.t('verified_yes') : this.t('verified_no'))), m("td", null, m("input", {
        className: "FormControl",
        type: "number",
        min: "0",
        max: "100",
        step: "0.01",
        style: {
          maxWidth: 90
        },
        placeholder: this.t('commission_global'),
        value: (_s$commission_rate = s.commission_rate) != null ? _s$commission_rate : '',
        onchange: e => this.saveCommission(s, e.target.value)
      })), m("td", null, this.rowActions(s)));
    }))));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/SellersView', SellersView);

/***/ },

/***/ "./src/admin/components/views/SettingsView.tsx"
/*!*****************************************************!*\
  !*** ./src/admin/components/views/SettingsView.tsx ***!
  \*****************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SettingsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../../../common/components/ConfirmModal */ "./src/common/components/ConfirmModal.tsx");
/* harmony import */ var _SigningKeyCard__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../SigningKeyCard */ "./src/admin/components/SigningKeyCard.tsx");





const COMMON_TIMEZONES = ['America/Sao_Paulo', 'America/Manaus', 'America/Fortaleza', 'America/Recife', 'America/Belem', 'America/Cuiaba', 'America/Porto_Velho', 'America/Rio_Branco', 'America/Noronha', 'America/Argentina/Buenos_Aires', 'America/Santiago', 'America/Bogota', 'America/Lima', 'America/Mexico_City', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Anchorage', 'America/Phoenix', 'America/Toronto', 'America/Vancouver', 'America/Halifax', 'America/St_Johns', 'Europe/Lisbon', 'Europe/London', 'Europe/Madrid', 'Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Brussels', 'Europe/Stockholm', 'Europe/Oslo', 'Europe/Helsinki', 'Europe/Athens', 'Europe/Moscow', 'Europe/Istanbul', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Casablanca', 'Asia/Dubai', 'Asia/Jerusalem', 'Asia/Kolkata', 'Asia/Bangkok', 'Asia/Hong_Kong', 'Asia/Singapore', 'Asia/Shanghai', 'Asia/Tokyo', 'Asia/Seoul', 'Asia/Manila', 'Australia/Sydney', 'Australia/Melbourne', 'Australia/Perth', 'Pacific/Auckland', 'UTC'];

/**
 * Itens do menu do marketplace no fórum, na mesma ordem do submenu. A chave
 * casa com `navOn(key)` do forum/index.tsx; desligar adiciona a chave em
 * `marketplace.nav_disabled` (CSV).
 */
const NAV_ITEMS = [{
  key: 'marketplace',
  icon: 'fas fa-th-large',
  label: 'nav_item_marketplace',
  important: true
}, {
  key: 'shop',
  icon: 'fas fa-store',
  label: 'nav_item_shop',
  important: true
}, {
  key: 'cart',
  icon: 'fas fa-shopping-cart',
  label: 'nav_item_cart',
  important: true
}, {
  key: 'orders',
  icon: 'fas fa-receipt',
  label: 'nav_item_orders',
  important: true
}, {
  key: 'downloads',
  icon: 'fas fa-download',
  label: 'nav_item_downloads'
}, {
  key: 'courses_store',
  icon: 'fas fa-graduation-cap',
  label: 'nav_item_courses'
}, {
  key: 'my_courses',
  icon: 'fas fa-play-circle',
  label: 'nav_item_my_courses'
}, {
  key: 'store',
  icon: 'fas fa-store-alt',
  label: 'nav_item_store'
}, {
  key: 'packages',
  icon: 'fab fa-php',
  label: 'nav_item_packages'
}, {
  key: 'subscriptions',
  icon: 'fas fa-sync-alt',
  label: 'nav_item_subscriptions'
}, {
  key: 'refunds',
  icon: 'fas fa-undo-alt',
  label: 'nav_item_refunds'
}];
class SettingsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "attrs", void 0);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "resyncing", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "initialShopPath", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "githubStatus", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "githubStatusLoaded", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "githubConnecting", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "groups", []);
  }
  oninit(vnode) {
    var _app$forum;
    this.attrs = vnode.attrs;
    this.initialShopPath = String(((_app$forum = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum)) == null ? void 0 : _app$forum.attribute('marketplace_shop_path')) || '/shop');
    this.loadGroups();
  }
  async loadGroups() {
    try {
      const groups = await flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().store.find('groups');
      // Fora o guest (2): grupo premium só faz sentido para membros logados.
      this.groups = (groups || []).filter(g => Number(g.id()) !== 2).map(g => ({
        id: Number(g.id()),
        name: g.nameSingular()
      }));
      m.redraw();
    } catch (_unused) {
      this.groups = [];
    }
  }

  /** Select de grupo do Flarum ligado a um setting que guarda o ID ('' = nenhum). */
  groupSelect(key, label, noneLabel, hint) {
    return m("div", {
      className: "MpForm-field"
    }, m("label", null, label), m("select", {
      className: "FormControl",
      value: this.setting(key)() || '',
      onchange: e => this.setting(key)(e.target.value)
    }, [m("option", {
      key: "__none",
      value: ""
    }, noneLabel), ...this.groups.map(g => m("option", {
      key: g.id,
      value: String(g.id)
    }, g.name))]), hint ? m("p", {
      className: "MpForm-hint"
    }, hint) : null);
  }
  async loadGithubStatus() {
    this.githubStatusLoaded = true;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/admin/github/status');
      this.githubStatus = r.data;
    } catch (_unused2) {
      this.githubStatus = null;
    }
    m.redraw();
  }
  async rotateWebhookSecret() {
    const msg = this.t('github_webhook_rotate_confirm') || 'Gerar um novo secret? Os webhooks já configurados nos repositórios precisarão ser atualizados com o novo secret.';
    if (!confirm(msg)) return;
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('POST', '/marketplace/admin/github/webhook-secret');
      if (this.githubStatus && r != null && (_r$data = r.data) != null && _r$data.webhook_secret) this.githubStatus.webhook_secret = r.data.webhook_secret;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('github_webhook_rotated') || 'Secret rotacionado.');
    } catch (_unused3) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('github_webhook_rotate_failed') || 'Não foi possível rotacionar.');
    }
    m.redraw();
  }
  async connectGithub() {
    this.githubConnecting = true;
    m.redraw();
    try {
      var _r$data2;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('GET', '/marketplace/admin/github/authorize');
      if (r != null && (_r$data2 = r.data) != null && _r$data2.url) {
        window.location.href = r.data.url;
        return;
      }
    } catch (e) {
      var _e$response;
      const code = (e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) || 'github_connect_failed';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + code, {
        fallback: 'Falha ao conectar.'
      }));
    }
    this.githubConnecting = false;
    m.redraw();
  }
  async disconnectGithub() {
    try {
      var _this$githubStatus$co, _this$githubStatus;
      await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('POST', '/marketplace/admin/github/disconnect');
      this.githubStatus = {
        configured: (_this$githubStatus$co = (_this$githubStatus = this.githubStatus) == null ? void 0 : _this$githubStatus.configured) != null ? _this$githubStatus$co : false,
        connected: false,
        login: null
      };
      m.redraw();
    } catch (_unused4) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, 'Erro');
    }
  }
  ghT(k, fallback) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + k) || fallback;
  }
  renderGithubConnection() {
    if (!this.githubStatusLoaded) this.loadGithubStatus();
    const s = this.githubStatus;
    if (s && s.connected) {
      return m("div", {
        className: "MarketplaceAdmin-note",
        style: {
          marginTop: 10
        }
      }, m("i", {
        className: "fab fa-github"
      }), m("span", {
        style: {
          flex: 1
        }
      }, this.ghT('github_connected_as', 'Conectado') + (s.login ? ' - ' + s.login : '')), m("button", {
        type: "button",
        className: "MpAdminBtn MpAdminBtn--text",
        onclick: () => this.disconnectGithub()
      }, this.ghT('github_disconnect', 'Desconectar')));
    }
    return m("div", {
      style: {
        marginTop: 10
      }
    }, m("button", {
      type: "button",
      className: "MpAdminBtn",
      disabled: this.githubConnecting || (s ? !s.configured : false),
      onclick: () => this.connectGithub()
    }, m("i", {
      className: "fab fa-github"
    }), ' ', this.githubConnecting ? this.ghT('github_connecting', 'Conectando…') : this.ghT('github_connect', 'Conectar com GitHub')), s && !s.configured && m("p", {
      className: "MpForm-hint"
    }, this.ghT('github_configure_first', 'Preencha o Client ID/Secret e salve antes de conectar.')));
  }

  /** True quando o valor do input difere do que o navegador carregou no boot. */
  shopPathDirty() {
    const current = String(this.setting('marketplace.shop_path')() || '/shop');
    return current !== this.initialShopPath;
  }

  /** Proxy to the parent ExtensionPage's setting stream. */
  setting(key) {
    return this.attrs.page.setting(key);
  }

  /** Conjunto de chaves de menu desativadas (lê o CSV `marketplace.nav_disabled`). */
  navDisabledSet() {
    return new Set(String(this.setting('marketplace.nav_disabled')() || '').split(',').map(s => s.trim()).filter(Boolean));
  }
  toggleNav(key, enabled) {
    var _NAV_ITEMS$find;
    // Avisa antes de desligar um item crítico (Loja, Carrinho, etc.) — sem ele
    // o usuário perde acesso a partes centrais do marketplace.
    if (!enabled && (_NAV_ITEMS$find = NAV_ITEMS.find(i => i.key === key)) != null && _NAV_ITEMS$find.important) {
      const warn = this.ghT('nav_disable_warning', 'Atenção: este é um item importante do marketplace. Desativá-lo remove o acesso por ele no fórum. Continuar?');
      if (!window.confirm(warn)) {
        m.redraw();
        return;
      }
    }
    const s = this.navDisabledSet();
    if (enabled) s.delete(key);else s.add(key);
    this.setting('marketplace.nav_disabled')(Array.from(s).join(','));
  }
  resyncStripe() {
    if (this.resyncing) return;
    flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_3__["default"], {
      title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_resync_confirm_title') || 'Re-sincronizar Stripe?',
      message: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_resync_confirm') || 'Os IDs salvos serão substituídos por novos criados na conta atual. Útil ao trocar de test/live.',
      confirmLabel: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_resync_action') || 'Re-sincronizar',
      onConfirm: () => this.runResync()
    });
  }
  async runResync() {
    this.resyncing = true;
    m.redraw();
    try {
      var _d$synced, _d$skipped;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_2__.api)('POST', '/marketplace/admin/stripe/resync');
      const d = r.data || {};
      const failedCount = Array.isArray(d.failed) ? d.failed.length : 0;
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: failedCount > 0 ? 'warning' : 'success'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_resync_result', {
        synced: (_d$synced = d.synced) != null ? _d$synced : 0,
        skipped: (_d$skipped = d.skipped) != null ? _d$skipped : 0,
        failed: failedCount
      }) || "Sincronizados: ".concat(d.synced, ", ignorados: ").concat(d.skipped, ", falhas: ").concat(failedCount));
    } catch (e) {
      var _e$response2;
      const code = (e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) || 'stripe_resync_error';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + code) || code);
    } finally {
      this.resyncing = false;
      m.redraw();
    }
  }

  /** Título de card do bloco "Configurações". */
  sectionTitle(key, fallback) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + key) || fallback;
  }

  /**
   * Card padrão das configurações. Agrupa campos relacionados sob um título com
   * ícone e um texto de apoio, reusando os tokens --mp-* do design system.
   */
  card(opts) {
    return m("section", {
      className: "MpAdminCard"
    }, m("header", {
      className: "MpAdminCard-head"
    }, m("span", {
      className: "MpAdminCard-icon"
    }, m("i", {
      className: opts.icon
    })), m("div", {
      className: "MpAdminCard-heading"
    }, m("h3", {
      className: "MpAdminCard-title"
    }, opts.title), opts.hint ? m("p", {
      className: "MpAdminCard-hint"
    }, opts.hint) : null)), m("div", {
      className: "MpAdminCard-body MpForm"
    }, opts.children));
  }

  /** Sub-título dentro de um card, separando blocos relacionados. */
  subhead(title, hint) {
    return m("div", {
      className: "MpAdminCard-subhead"
    }, m("strong", null, title), hint ? m("p", {
      className: "MpForm-hint"
    }, hint) : null);
  }

  /** Toggle on/off no padrão .MpToggle ligado a um setting booleano ('1'/'0'). */
  toggle(opts) {
    const stream = this.setting(opts.key);
    const checked = opts.defaultOn ? stream() !== '0' : stream() === '1';
    return m("label", {
      className: "MpToggle"
    }, m("input", {
      type: "checkbox",
      checked: checked,
      onchange: e => stream(e.target.checked ? '1' : '0')
    }), m("span", {
      className: "MpToggle-track"
    }), m("span", {
      className: "MpToggle-label"
    }, opts.label, opts.hint ? m("small", null, opts.hint) : null));
  }

  /** Campo de texto/senha/número ligado direto ao stream do setting via bidi. */
  textField(key, label, type, hint) {
    if (type === void 0) {
      type = 'text';
    }
    return m("div", {
      className: "MpForm-field"
    }, m("label", null, label), m("input", {
      className: "FormControl",
      type: type,
      bidi: this.setting(key)
    }), hint ? m("p", {
      className: "MpForm-hint"
    }, hint) : null);
  }

  /** Campo numérico com clamp [min,max] e fallback, mantendo o stream string. */
  numberField(opts) {
    var _opts$step;
    const stream = this.setting(opts.key);
    return m("div", {
      className: "MpForm-field"
    }, m("label", null, opts.label), m("input", {
      className: "FormControl",
      type: "number",
      min: String(opts.min),
      max: String(opts.max),
      step: String((_opts$step = opts.step) != null ? _opts$step : 1),
      value: stream() || String(opts.def),
      oninput: e => {
        const raw = e.target.value;
        const parsed = opts.integer ? parseInt(raw || String(opts.def), 10) : parseFloat(raw || String(opts.def));
        const v = Math.max(opts.min, Math.min(opts.max, isNaN(parsed) ? opts.def : parsed));
        stream(String(v));
      }
    }), opts.hint ? m("p", {
      className: "MpForm-hint"
    }, opts.hint) : null);
  }
  selectField(key, label, options, hint) {
    return m("div", {
      className: "MpForm-field"
    }, m("label", null, label), m("select", {
      className: "FormControl",
      value: this.setting(key)(),
      onchange: e => this.setting(key)(e.target.value)
    }, options.map(o => m("option", {
      key: o,
      value: o
    }, o))), hint ? m("p", {
      className: "MpForm-hint"
    }, hint) : null);
  }
  t(k) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.' + k);
  }
  view() {
    return m("div", {
      className: "MarketplaceSettings"
    }, m("div", {
      className: "MarketplaceSettings-grid"
    }, this.cardStore(), this.cardPayments(), this.cardCommission(), this.cardFeatures(), this.cardGiftCards(), this.cardBump(), this.cardEmails(), this.cardNav(), this.cardSecurity(), m(_SigningKeyCard__WEBPACK_IMPORTED_MODULE_4__["default"], null), this.cardAdvanced()), m("div", {
      className: "MarketplaceSettings-saveBar"
    }, this.attrs.page.submitButton()));
  }

  /** Loja: identidade, URL, fuso e tipos de produto. */
  cardStore() {
    return this.card({
      icon: 'fas fa-store',
      title: this.t('store'),
      hint: this.sectionTitle('store_card_hint', 'Identidade, endereço e tipos de produto que sua loja vende.'),
      children: m('[', null, this.textField('marketplace.store_name', this.t('store_name')), m("div", {
        className: "MpForm-field"
      }, m("label", null, this.t('shop_path')), m("input", {
        className: "FormControl",
        type: "text",
        placeholder: "/shop",
        value: this.setting('marketplace.shop_path')() || '/shop',
        oninput: e => {
          let v = e.target.value.toLowerCase();
          v = v.replace(/[^a-z0-9\-/]/g, '');
          if (v && v[0] !== '/') v = '/' + v;
          this.setting('marketplace.shop_path')(v || '/shop');
        }
      }), m("p", {
        className: "MpForm-hint"
      }, this.t('shop_path_hint')), this.shopPathDirty() && m("p", {
        className: "MpForm-hint MpForm-hint--warn"
      }, m("i", {
        className: "fas fa-info-circle"
      }), ' ', this.t('shop_path_reload_hint') || 'Após salvar, recarregue qualquer aba do fórum aberta para a nova URL passar a funcionar.')), m("div", {
        className: "MpForm-field"
      }, m("label", null, this.t('timezone') || 'Timezone'), m("select", {
        className: "FormControl",
        value: this.setting('marketplace.timezone')() || 'America/Sao_Paulo',
        onchange: e => this.setting('marketplace.timezone')(e.target.value)
      }, COMMON_TIMEZONES.map(tz => m("option", {
        key: tz,
        value: tz
      }, tz.replace(/_/g, ' ')))), m("p", {
        className: "MpForm-hint"
      }, this.t('timezone_hint') || 'Fuso usado em horários exibidos no admin e nos comandos console. Não afeta o storage (sempre UTC).')), this.subhead(this.t('shop_types_title') || 'Tipos de produto disponíveis', this.t('shop_types_hint') || 'Desligue os tipos que você não vende. Produtos do tipo desabilitado somem da loja, do checkout e da página de detalhe.'), m("div", {
        className: "MpForm-toggles"
      }, ['physical', 'digital', 'composer', 'pool', 'course', 'book', 'plans'].map(kind => this.toggle({
        key: 'marketplace.' + kind + '_enabled',
        label: this.t(kind + '_enabled'),
        hint: this.t(kind + '_enabled_hint')
      }))))
    });
  }

  /** Pagamentos & Stripe: moeda, conversão, frete, chaves e taxas. */
  cardPayments() {
    return this.card({
      icon: 'fab fa-stripe-s',
      title: this.sectionTitle('payments_card_title', 'Pagamentos & Stripe'),
      hint: this.sectionTitle('payments_card_hint', 'Moeda, conversão de câmbio, frete e a integração de pagamento via Stripe.'),
      children: m('[', null, this.subhead(this.t('currency')), m("div", {
        className: "MpForm-row3"
      }, this.selectField('marketplace.currency', this.t('currency_code'), ['BRL', 'USD', 'EUR', 'GBP', 'CAD', 'AUD']), this.textField('marketplace.currency_symbol', this.t('currency_symbol')), this.selectField('marketplace.currency_position', this.t('currency_position'), ['before', 'after'])), m("div", {
        className: "MpForm-row2"
      }, this.textField('marketplace.decimal_separator', this.t('decimal_separator')), this.textField('marketplace.thousand_separator', this.t('thousand_separator'))), this.subhead(this.t('fx_section') || 'Currency conversion', this.t('fx_section_hint') || 'Customers viewing the forum in English see prices in USD. The store still charges in the configured currency.'), this.textField('marketplace.fx_usd', this.t('fx_usd'), 'number', this.t('fx_usd_hint') || '1 BRL = X USD. Update periodically.'), this.subhead(this.t('shipping')), m("div", {
        className: "MpForm-row2"
      }, this.textField('marketplace.free_shipping_over', this.t('free_shipping_over'), 'number'), this.textField('marketplace.default_shipping_cost', this.t('default_shipping_cost'), 'number')), this.subhead(this.t('stripe')), this.toggle({
        key: 'marketplace.stripe_enabled',
        label: this.t('stripe_enabled')
      }), this.stripeModeSelect(), this.textField('marketplace.stripe_publishable_key', this.t('stripe_publishable_key')), this.textField('marketplace.stripe_secret_key', this.t('stripe_secret_key'), 'password'), this.textField('marketplace.stripe_webhook_secret', this.t('stripe_webhook_secret'), 'password'), m("p", {
        className: "MpForm-hint"
      }, this.t('webhook_url'), ": ", m("code", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl'), "/marketplace/stripe/webhook")), m("div", {
        className: "MpForm-field"
      }, m("button", {
        type: "button",
        className: "MpAdminBtn",
        disabled: this.resyncing,
        onclick: () => this.resyncStripe()
      }, m("i", {
        className: this.resyncing ? 'fas fa-circle-notch fa-spin' : 'fas fa-sync-alt'
      }), ' ', this.t('stripe_resync') || 'Re-sincronizar Stripe'), m("p", {
        className: "MpForm-hint"
      }, this.t('stripe_resync_hint') || 'Recria os Stripe Products + Prices de TODOS os produtos recorrentes na conta Stripe atual. Use após trocar de modo test → live (ou vice-versa) para que os IDs antigos não causem erro "No such price". Assinantes existentes mantêm o Price antigo até upgrade/downgrade.')), this.subhead(this.t('stripe_fees') || 'Repasse de taxa Stripe'), this.toggle({
        key: 'marketplace.stripe_fee_passthrough',
        label: this.t('stripe_fee_passthrough') || 'Repassar taxa de processamento ao cliente',
        hint: this.t('stripe_fee_passthrough_hint') || 'Adiciona uma linha "Taxa de processamento" no checkout, calculada via gross-up para que você receba o valor cheio. Cobre a taxa que o Stripe deduz da sua conta.'
      }), this.textField('marketplace.stripe_fee_percent', this.t('stripe_fee_percent'), 'text', this.t('stripe_fee_percent_hint') || 'Percentual da taxa Stripe (ex.: 3.99 para 3.99% no BR; 2.9 para 2.9% global). Confira na sua dashboard.'), this.textField('marketplace.stripe_fee_fixed', this.t('stripe_fee_fixed'), 'text', this.t('stripe_fee_fixed_hint') || 'Valor fixo cobrado por transação (ex.: 0.40 BR; 0.30 USD).'))
    });
  }

  /** Comissão & repasses: marketplace multivendedor + Stripe Connect. */
  cardCommission() {
    return this.card({
      icon: 'fas fa-hand-holding-usd',
      title: this.sectionTitle('commission_card_title', 'Comissão & repasses'),
      hint: this.t('sellers_hint') || 'Permite que membros com a permissão "Abrir loja" vendam pelo marketplace. As lojas nascem pendentes e você aprova na aba Vendedores.',
      children: m('[', null, this.toggle({
        key: 'marketplace.sellers_enabled',
        label: this.t('sellers_enabled') || 'Ativar marketplace multivendedor',
        hint: this.t('sellers_enabled_hint') || 'Quando ligado, membros autorizados veem a área "Minha Loja" no fórum.'
      }), m("div", {
        className: "MpForm-field"
      }, m("label", null, this.t('commission_percent') || 'Comissão da plataforma (%)'), m("input", {
        className: "FormControl",
        type: "number",
        min: "0",
        max: "100",
        step: "0.01",
        value: this.setting('marketplace.commission_percent')() || '10',
        oninput: e => {
          const v = Math.max(0, Math.min(100, parseFloat(e.target.value || '10') || 0));
          this.setting('marketplace.commission_percent')(String(v));
        }
      }), m("p", {
        className: "MpForm-hint"
      }, this.t('commission_percent_hint') || 'Percentual que a plataforma retém sobre cada venda de vendedor. Pode ser sobrescrito por vendedor na aba Vendedores. O repasse do restante chega na fase do Stripe Connect.')), this.subhead(this.t('connect_section') || 'Stripe Connect (vendedores)'), m("div", {
        className: "MpForm-field"
      }, m("label", null, this.t('connect_client_id') || 'Stripe Connect Client ID (ca_…)'), m("input", {
        className: "FormControl",
        type: "text",
        bidi: this.setting('marketplace.stripe_connect_client_id')
      }), m("p", {
        className: "MpForm-hint"
      }, this.t('connect_client_id_hint') || 'No painel do Stripe → Connect → Settings, copie o OAuth client ID (ca_…) do seu app Standard e cole aqui. Use a Callback URL abaixo no campo Redirects do app.'), m("p", {
        className: "MpForm-hint"
      }, this.t('connect_callback_label') || 'Callback URL', ": ", m("code", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl'), "/marketplace/connect/callback"))))
    });
  }

  /** Recursos: contas automáticas, avaliações, embed em posts. */
  cardFeatures() {
    return this.card({
      icon: 'fas fa-sliders-h',
      title: this.sectionTitle('features_card_title', 'Recursos'),
      hint: this.sectionTitle('features_card_hint', 'Contas de comprador, avaliações de produto e cards de embed em posts.'),
      children: m('[', null, this.subhead(this.t('accounts') || 'Contas de usuário'), this.toggle({
        key: 'marketplace.auto_create_user',
        label: this.t('auto_create_user') || 'Criar conta automaticamente ao comprar',
        hint: this.t('auto_create_user_hint') || 'Se o comprador não tiver conta no fórum, cria uma automaticamente com o e-mail do checkout. O link para definir a senha é incluído no e-mail de boas-vindas.'
      }), this.subhead(this.t('reviews')), this.toggle({
        key: 'marketplace.allow_reviews',
        label: this.t('allow_reviews')
      }), this.toggle({
        key: 'marketplace.require_purchase_to_review',
        label: this.t('require_purchase')
      }), this.subhead(this.t('embed') || 'Embed em posts', this.t('embed_hint') || 'Quando alguém cola um link de produto da loja num post, vira um card visual com imagem, preço e descrição (igual Discord faz com YouTube).'), this.toggle({
        key: 'marketplace.embed_enabled',
        label: this.t('embed_enabled') || 'Ativar embed de produtos em posts'
      }), this.subhead(this.t('refund_requests') || 'Solicitações de reembolso', this.t('refund_requests_hint') || 'Permite que o cliente abra solicitações de reembolso pelo painel /my/orders. Avalie cada caso manualmente - produto digital geralmente não é reembolsado.'), this.toggle({
        key: 'marketplace.refund_requests_enabled',
        label: this.t('refund_requests_enabled') || 'Ativar painel de solicitações de reembolso'
      }), this.numberField({
        key: 'marketplace.refund_request_window_days',
        label: this.t('refund_request_window_days') || 'Janela para solicitar (dias após pagamento)',
        min: 1,
        max: 180,
        def: 14,
        integer: true,
        hint: this.t('refund_request_window_days_hint') || 'Após esse prazo a partir do paid_at, o botão "Solicitar reembolso" desaparece para o cliente.'
      }), this.toggle({
        key: 'marketplace.payout_escrow_enabled',
        defaultOn: true,
        label: this.t('payout_escrow_enabled') || 'Reter repasse ao vendedor até fechar a janela de reembolso',
        hint: this.t('payout_escrow_enabled_hint') || 'Com escrow ligado, o Transfer ao vendedor só sai após paid_at + a janela acima. Reembolso na janela cancela o repasse retido, sem estorno de Transfer (evita saldo negativo na conta Connect).'
      }), this.subhead(this.t('discovery') || 'Descoberta e curadoria'), this.toggle({
        key: 'marketplace.collections_enabled',
        defaultOn: true,
        label: this.t('collections_enabled') || 'Ativar coleções curadas',
        hint: this.t('collections_enabled_hint') || 'Desligado, as coleções somem do menu, as páginas /collections e /collection ficam indisponíveis e a gestão no admin é bloqueada.'
      }))
    });
  }

  /** GitHub / Composer: sync de releases e conexão OAuth. */
  cardGithub() {
    var _this$githubStatus2;
    return m('[', null, this.subhead(this.t('github_title') || 'GitHub (Composer)', this.t('github_hint') || 'Conecte produtos Composer a um repositório GitHub para puxar releases e o README automaticamente.'), this.toggle({
      key: 'marketplace.github_release_sync_enabled',
      label: this.t('github_sync_enabled') || 'Sincronização automática de releases',
      hint: this.t('github_sync_enabled_hint') || 'Importa novas releases dos produtos com repositório configurado. Roda de hora em hora como reforço; com o webhook abaixo, a importação é imediata ao publicar a release.',
      defaultOn: true
    }), this.subhead(this.t('github_webhook_title') || 'Webhook (tempo real)', this.t('github_webhook_hint') || 'Adicione um webhook no repositório para importar a release no instante em que ela é publicada, sem esperar o sync.'), m("p", {
      className: "MpForm-hint"
    }, this.t('github_webhook_url_label') || 'Payload URL', ": ", m("code", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl'), "/marketplace/github/webhook")), m("p", {
      className: "MpForm-hint"
    }, this.t('github_webhook_secret_label') || 'Secret', ": ", m("code", null, ((_this$githubStatus2 = this.githubStatus) == null ? void 0 : _this$githubStatus2.webhook_secret) || '…'), ' ', m("button", {
      type: "button",
      className: "MpAdminBtn MpAdminBtn--text",
      onclick: () => this.rotateWebhookSecret()
    }, m("i", {
      className: "fas fa-rotate"
    }), " ", this.t('github_webhook_rotate') || 'Rotacionar')), m("p", {
      className: "MpForm-hint"
    }, this.t('github_webhook_setup_hint') || 'No GitHub: Settings → Webhooks → Add webhook. Content type: application/json, event "Releases". Cole a URL e o secret acima.'), this.subhead(this.t('github_oauth_title') || 'Conexão OAuth'), m("p", {
      className: "MpForm-hint"
    }, this.t('github_oauth_hint') || 'Crie um GitHub OAuth App e cole o Client ID/Secret. Use a URL de callback abaixo no campo "Authorization callback URL" do app.'), m("p", {
      className: "MpForm-hint"
    }, this.t('github_callback_label') || 'Callback URL', ": ", m("code", null, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl'), "/marketplace/github/callback")), this.textField('marketplace.github_oauth_client_id', this.t('github_client_id')), this.textField('marketplace.github_oauth_client_secret', this.t('github_client_secret'), 'password'), this.renderGithubConnection(), this.subhead(this.t('github_advanced') || 'Avançado'), this.textField('marketplace.github_token', this.t('github_token'), 'password', this.t('github_token_hint') || 'Alternativa ao OAuth: cole um token pessoal (read-only). A conexão OAuth preenche este campo automaticamente.'));
  }

  /** Gift cards: liga/desliga a venda + personaliza a página (título, descrição, denominações). */
  cardGiftCards() {
    return this.card({
      icon: 'fas fa-gift',
      title: this.t('gift_cards_title') || 'Gift cards',
      hint: this.t('gift_cards_hint') || 'Venda de vale-presente e a página que o comprador vê.',
      children: [this.toggle({
        key: 'marketplace.giftcards_enabled',
        label: this.t('gift_enabled') || 'Ativar venda de gift cards',
        defaultOn: true
      }), this.toggle({
        key: 'marketplace.giftcard_allow_custom',
        label: this.t('gift_allow_custom') || 'Permitir valor personalizado',
        defaultOn: true
      }), this.numberField({
        key: 'marketplace.giftcard_min',
        label: this.t('gift_min') || 'Valor mínimo',
        min: 1,
        max: 100000,
        step: 1,
        def: 10
      }), this.numberField({
        key: 'marketplace.giftcard_max',
        label: this.t('gift_max') || 'Valor máximo',
        min: 1,
        max: 100000,
        step: 1,
        def: 1000
      }), this.textField('marketplace.giftcard_presets', this.t('gift_presets') || 'Denominações prontas', 'text', this.t('gift_presets_hint') || 'Valores separados por vírgula (ex.: 25, 50, 100, 200). Aparecem como botões na página.'), this.textField('marketplace.giftcard_page_title', this.t('gift_page_title') || 'Título da página (opcional)'), this.textField('marketplace.giftcard_page_desc', this.t('gift_page_desc') || 'Descrição da página (opcional)')]
    });
  }

  /** Bump (subir anúncio): intervalo entre subidas e tier premium por grupo. */
  cardBump() {
    return this.card({
      icon: 'fas fa-arrow-up',
      title: this.t('bump_title') || 'Subir anúncio (bump)',
      hint: this.t('bump_hint') || 'O vendedor sobe o produto ao topo da loja; se houver discussão vinculada, ela também sobe no fórum. Defina o intervalo mínimo entre subidas.',
      children: [this.toggle({
        key: 'marketplace.bump_enabled',
        label: this.t('bump_enabled') || 'Ativar o recurso de subir anúncio',
        defaultOn: true
      }), this.numberField({
        key: 'marketplace.bump_cooldown_hours',
        label: this.t('bump_cooldown_hours') || 'Intervalo entre subidas (horas)',
        min: 0,
        max: 8760,
        step: 1,
        def: 24,
        integer: true
      }), this.numberField({
        key: 'marketplace.bump_cooldown_hours_premium',
        label: this.t('bump_cooldown_premium') || 'Intervalo para assinantes premium (horas)',
        min: 0,
        max: 8760,
        step: 1,
        def: 6,
        integer: true,
        hint: this.t('bump_cooldown_premium_hint') || 'Assinantes do grupo premium abaixo sobem com mais frequência.'
      }), this.groupSelect('marketplace.bump_premium_group_id', this.t('bump_premium_group') || 'Grupo premium', this.t('bump_premium_group_none') || '- Sem tier premium -', this.t('bump_premium_group_hint') || 'Membros deste grupo do Flarum usam o intervalo premium (normalmente concedido por um plano). Você também pode ativar o bump premium direto num plano.')]
    });
  }

  /** E-mails automáticos: lembretes, expiração, boas-vindas. */
  cardEmails() {
    return this.card({
      icon: 'fas fa-envelope',
      title: this.t('emails') || 'E-mails automáticos',
      hint: this.t('emails_hint') || 'Usa o sistema de e-mail do Flarum (configurado em "E-mail" no admin do Flarum). Disparos diários são feitos via cron - configure php flarum schedule:run no servidor.',
      children: m('[', null, this.toggle({
        key: 'marketplace.email_renewal_enabled',
        label: this.t('email_renewal_enabled') || 'Lembrete de renovação',
        hint: this.t('email_renewal_hint') || 'Manda lembrete de renovação X dias antes da próxima cobrança.'
      }), this.textField('marketplace.email_renewal_days_before', this.t('email_renewal_days_before'), 'number'), this.toggle({
        key: 'marketplace.email_expired_enabled',
        label: this.t('email_expired_enabled') || 'Aviso de assinatura expirada',
        hint: this.t('email_expired_hint') || 'Avisa o cliente quando a assinatura é cancelada/expira (após falha de pagamento ou fim do período).'
      }), this.toggle({
        key: 'marketplace.email_welcome_enabled',
        label: this.t('email_welcome_enabled') || 'E-mail de boas-vindas',
        hint: this.t('email_welcome_hint') || 'Manda e-mail de boas-vindas após o primeiro pedido pago.'
      }), this.toggle({
        key: 'marketplace.abandoned_cart_enabled',
        label: this.t('abandoned_cart_enabled') || 'Lembrete de carrinho abandonado',
        hint: this.t('abandoned_cart_hint') || 'Avisa o comprador (in-app + e-mail) quando ele deixa itens no carrinho por um tempo.'
      }), this.textField('marketplace.abandoned_cart_hours', this.t('abandoned_cart_hours') || 'Horas até considerar abandonado', 'number'))
    });
  }

  /** Menu do marketplace: liga/desliga cada item do submenu no fórum. */
  cardNav() {
    return this.card({
      icon: 'fas fa-bars',
      title: this.ghT('nav_title', 'Menu do marketplace'),
      hint: this.ghT('nav_hint', 'Ligue ou desligue cada item do menu do marketplace no fórum. Itens de recursos desligados (Cursos, Livros, Pacotes, Loja, Reembolsos) só aparecem se o recurso também estiver ligado.'),
      children: m("div", {
        className: "MpForm-toggles"
      }, NAV_ITEMS.map(item => {
        const enabled = !this.navDisabledSet().has(item.key);
        return m("label", {
          className: "MpToggle",
          key: item.key
        }, m("input", {
          type: "checkbox",
          checked: enabled,
          onchange: e => this.toggleNav(item.key, e.target.checked)
        }), m("span", {
          className: "MpToggle-track"
        }), m("span", {
          className: "MpToggle-label"
        }, m("i", {
          className: item.icon,
          style: {
            marginRight: 8,
            width: 16,
            textAlign: 'center'
          }
        }), this.ghT(item.label, item.key)));
      }))
    });
  }

  /** Segurança: proteção de licenças (multi-domínio, TTLs, telemetria). */
  cardSecurity() {
    return this.card({
      icon: 'fas fa-shield-alt',
      title: this.t('license_protection') || 'Proteção de licenças',
      hint: this.t('license_protection_hint') || 'Configurações da Camada 5 (multi-domínio + telemetria) e Camada 1 (payload server-side).',
      children: m('[', null, this.numberField({
        key: 'marketplace.license_max_domains',
        label: this.t('license_max_domains') || 'Domínios autorizados por licença',
        min: 1,
        max: 50,
        def: 3,
        integer: true,
        hint: this.t('license_max_domains_hint') || 'Quantos domínios diferentes a mesma chave pode autorizar (default 3 = cobre dev + staging + prod). Acima disso, /license/check rejeita e o admin é alertado.'
      }), this.numberField({
        key: 'marketplace.license_suspicious_window_h',
        label: this.t('license_suspicious_window_h') || 'Janela de detecção de vazamento (horas)',
        min: 1,
        max: 720,
        def: 24,
        integer: true,
        hint: this.t('license_suspicious_window_h_hint') || 'Se mais domínios novos surgirem que o limite acima nessa janela, a licença é marcada como "suspeita" no painel.'
      }), this.numberField({
        key: 'marketplace.license_payload_ttl',
        label: this.t('license_payload_ttl') || 'TTL do payload server-side (segundos)',
        min: 300,
        max: 86400,
        step: 60,
        def: 3600,
        integer: true,
        hint: this.t('license_payload_ttl_hint') || 'Por quanto tempo o payload assinado é válido. Mínimo 5 min, máximo 24 h. Menor = revoga mais rápido; maior = menos chamadas ao servidor.'
      }), this.toggle({
        key: 'marketplace.allow_self_regenerate',
        label: this.t('allow_self_regenerate') || 'Permitir cliente regenerar a própria chave',
        hint: this.t('allow_self_regenerate_hint') || 'Quando desligado, o botão "Regenerar chave" some do /my/ - toda rotação de chave precisa passar pelo suporte. Revogações manuais ("Revogar" no painel) já bloqueiam regenerate independente desse toggle.'
      }), this.numberField({
        key: 'marketplace.ticket_link_ttl',
        label: this.t('ticket_link_ttl') || 'TTL do link de ingresso (segundos)',
        min: 60,
        max: 3600,
        step: 30,
        def: 360,
        integer: true,
        hint: this.t('ticket_link_ttl_hint') || 'Validade do link assinado de download de asset pool (QR code). Regenerado a cada visita ao /my/ticket - link antigo expira para não vazar via screenshot. Mín. 60s, máx. 1h. Default 360s (6 min).'
      }))
    });
  }

  /** Avançado: GitHub / Composer (config técnica, menos usada no dia a dia). */
  cardAdvanced() {
    return this.card({
      icon: 'fab fa-github',
      title: this.sectionTitle('advanced_card_title', 'GitHub / Composer'),
      hint: this.sectionTitle('advanced_card_hint', 'Integração com GitHub para produtos Composer: sync de releases e conexão OAuth.'),
      children: this.cardGithub()
    });
  }

  /**
   * Dropdown de Stripe mode (test/live) com detecção automática de troca.
   *
   * Comportamento ao alternar:
   *   1. Captura o secret atual ANTES de aplicar a troca — esse valor é a
   *      key do modo que estamos saindo (test, se vai pra live; vice-versa).
   *   2. Pergunta ao admin se quer (a) preservar essa key como BACKUP em
   *      `stripe_secret_key_alt` (refunds de pagamentos do modo antigo
   *      continuam funcionando via StripeCheckout::refundPaymentIntent
   *      que tem fallback pra alt key) e (b) sincronizar produtos pra
   *      conta nova depois.
   *   3. Se confirmado: salva alt-key, limpa o secret-key field (admin
   *      precisa colar a nova key), aplica a troca de modo, e oferece
   *      rodar o resync imediatamente.
   *   4. Se cancelado: reverte o dropdown (não troca o modo).
   *
   * O campo "Alternate secret key (previous mode)" foi REMOVIDO da UI —
   * ele agora é gerenciado automaticamente nessa transição. O valor
   * persistido segue lá no DB, só não fica exposto na tela.
   */
  stripeModeSelect() {
    const setting = this.setting('marketplace.stripe_mode');
    const currentMode = setting() || 'test';
    return m("div", {
      className: "MpForm-field"
    }, m("label", null, this.t('stripe_mode')), m("select", {
      className: "FormControl",
      value: currentMode,
      onchange: e => {
        const target = e.target;
        const newMode = target.value;
        const oldMode = currentMode;
        if (newMode === oldMode) return;
        const secretStream = this.setting('marketplace.stripe_secret_key');
        const altStream = this.setting('marketplace.stripe_secret_key_alt');
        const currentSecret = (secretStream() || '').toString();

        // Só prompta backup se o secret atual parece a key do modo
        // que estamos saindo (sk_test_* vs sk_live_*). Caso contrário
        // (campo vazio, ou já contendo a key do modo novo — admin
        // colou antes de trocar o dropdown), pula direto.
        const looksLikeOldModeKey = oldMode === 'test' && /^sk_test_/.test(currentSecret) || oldMode === 'live' && /^sk_live_/.test(currentSecret);
        const applyModeChange = () => {
          altStream(currentSecret);
          secretStream('');
          this.setting('marketplace.stripe_publishable_key')('');
          this.setting('marketplace.stripe_webhook_secret')('');
          setting(newMode);
          m.redraw();
        };
        if (looksLikeOldModeKey) {
          // Volta o select pro modo antigo até admin confirmar.
          target.value = oldMode;
          flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().modal.show(_common_components_ConfirmModal__WEBPACK_IMPORTED_MODULE_3__["default"], {
            title: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_title') || 'Trocar modo Stripe?',
            message: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_confirm', {
              from: oldMode,
              to: newMode
            }) || "Voc\xEA est\xE1 trocando o modo Stripe de ".concat(oldMode, " para ").concat(newMode, ". A chave atual ser\xE1 preservada como backup (para reembolsos do modo ").concat(oldMode, ") e o campo \"Secret key\" ser\xE1 limpo para voc\xEA colar a nova chave."),
            confirmLabel: flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_action') || 'Trocar para ' + newMode,
            onConfirm: () => {
              applyModeChange();
              setTimeout(() => {
                flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
                  type: 'info',
                  dismissible: true
                }, flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_done', {
                  to: newMode
                }) || "Modo trocado para ".concat(newMode, ". Cole a nova chave secreta, salve e depois clique em \"Re-sincronizar Stripe\" para recriar os produtos na conta nova."));
              }, 50);
            }
          });
          return;
        }

        // Sem chave parecida com o modo antigo — troca direto.
        setting(newMode);
        m.redraw();
      }
    }, m("option", {
      value: "test"
    }, this.t('stripe_mode_test')), m("option", {
      value: "live"
    }, this.t('stripe_mode_live'))), m("p", {
      className: "MpForm-hint"
    }, this.t('stripe_mode_hint') || 'Ao trocar de modo, a chave atual é preservada automaticamente como backup (para reembolsos de pagamentos antigos). Depois de trocar, cole a chave nova e clique em "Re-sincronizar Stripe".'));
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/SettingsView', SettingsView);

/***/ },

/***/ "./src/admin/components/views/SubscriptionsView.tsx"
/*!**********************************************************!*\
  !*** ./src/admin/components/views/SubscriptionsView.tsx ***!
  \**********************************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ SubscriptionsView)
/* harmony export */ });
/* harmony import */ var _babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! @babel/runtime/helpers/esm/defineProperty */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/defineProperty.js");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var _common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../../../common/components/Skeleton */ "./src/common/components/Skeleton.tsx");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! flarum/common/components/Button */ "flarum/common/components/Button");
/* harmony import */ var flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _common_utils_api__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../../common/utils/api */ "./src/common/utils/api.ts");
/* harmony import */ var _common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../../common/components/confirmAsync */ "./src/common/components/confirmAsync.ts");






class SubscriptionsView {
  constructor() {
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "subs", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "loading", true);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "search", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "status", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "showForm", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "saving", false);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "searchTimer", null);
    // Pickers data
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "productOpts", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "userOpts", []);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "userSearch", '');
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "userSearchTimer", null);
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "draft", this.emptyDraft());
    /** ID da sub que está sendo reativada (pra spinner inline no botão). */
    (0,_babel_runtime_helpers_esm_defineProperty__WEBPACK_IMPORTED_MODULE_0__["default"])(this, "reactivating", null);
  }
  emptyDraft() {
    return {
      user_id: 0,
      user_label: '',
      product_id: 0,
      status: 'active',
      started_at: '',
      current_period_end: '',
      cancel_at_period_end: false,
      sync_stripe: true,
      // Cria Customer + Subscription no Stripe
      charge_next_cycle_only: true,
      // trial_end = period_end (não cobra agora)
      send_email: true
    };
  }
  oninit() {
    this.load();
    this.loadProducts();
  }
  async loadProducts() {
    try {
      var _r$data;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/products');
      this.productOpts = ((_r$data = r.data) != null ? _r$data : []).filter(p => p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly').map(p => ({
        id: p.id,
        name: p.name,
        billing_cycle: p.billing_cycle
      }));
      m.redraw();
    } catch (_unused) {
      /* silent */
    }
  }
  async searchUsers() {
    if (!this.userSearch || this.userSearch.length < 2) {
      this.userOpts = [];
      m.redraw();
      return;
    }
    try {
      var _json$data;
      // Flarum: GET /api/users?filter[q]=...
      const apiUrl = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().forum.attribute('apiUrl') || '/api') + '/users?filter[q]=' + encodeURIComponent(this.userSearch);
      const res = await fetch(apiUrl, {
        credentials: 'include',
        headers: {
          'X-CSRF-Token': (flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().session).csrfToken
        }
      });
      const json = await res.json();
      const items = ((_json$data = json == null ? void 0 : json.data) != null ? _json$data : []).slice(0, 8).map(u => {
        var _u$attributes$usernam, _u$attributes, _u$attributes$email, _u$attributes2;
        return {
          id: Number(u.id),
          username: (_u$attributes$usernam = (_u$attributes = u.attributes) == null ? void 0 : _u$attributes.username) != null ? _u$attributes$usernam : '',
          email: (_u$attributes$email = (_u$attributes2 = u.attributes) == null ? void 0 : _u$attributes2.email) != null ? _u$attributes$email : ''
        };
      });
      this.userOpts = items;
    } catch (_unused2) {
      this.userOpts = [];
    }
    m.redraw();
  }
  async saveManual() {
    if (this.saving) return;
    if (!this.draft.user_id || !this.draft.product_id) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('manual_missing_user_product') || 'Selecione cliente e produto');
      return;
    }
    this.saving = true;
    try {
      var _r$data2, _r$data3, _r$data4;
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', '/marketplace/admin/subscriptions', this.draft);
      const sentEmail = !!((_r$data2 = r.data) != null && _r$data2.email_sent);
      const stripeSynced = !!((_r$data3 = r.data) != null && _r$data3.stripe_synced);
      const stripeError = (_r$data4 = r.data) == null ? void 0 : _r$data4.stripe_error;

      // Múltiplas mensagens — uma por aspecto. Erro Stripe vira warning.
      if (this.draft.sync_stripe && stripeError) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'warning'
        }, (this.t('manual_stripe_failed') || 'Assinatura criada localmente, mas Stripe falhou: ') + stripeError);
      } else if (this.draft.sync_stripe && stripeSynced) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'success'
        }, this.draft.charge_next_cycle_only ? this.t('manual_stripe_synced_trial') || 'Assinatura criada no Stripe em modo trial - cliente só será cobrado na próxima renovação' : this.t('manual_stripe_synced') || 'Assinatura criada e sincronizada no Stripe');
      } else {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'success'
        }, this.t('manual_created') || 'Assinatura criada');
      }
      if (this.draft.send_email && !sentEmail) {
        flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
          type: 'warning'
        }, this.t('manual_created_email_failed') || 'O e-mail informativo falhou (veja log do cliente)');
      }
      this.draft = this.emptyDraft();
      this.userOpts = [];
      this.userSearch = '';
      this.showForm = false;
      await this.load();
    } catch (e) {
      var _e$response$error, _e$response;
      const err = (_e$response$error = e == null || (_e$response = e.response) == null ? void 0 : _e$response.error) != null ? _e$response$error : 'error';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('err_' + err) || this.t('manual_error') || 'Erro ao criar');
    } finally {
      this.saving = false;
      m.redraw();
    }
  }
  async load() {
    var _r$data5;
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.status) params.set('status', this.status);
    const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('GET', '/marketplace/admin/subscriptions?' + params.toString());
    this.subs = (_r$data5 = r.data) != null ? _r$data5 : [];
    this.loading = false;
    m.redraw();
  }
  t(k, vars) {
    return flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().translator.trans('ramon-marketplace.admin.subscriptions.' + k, vars);
  }
  renderManualForm() {
    return m("div", {
      className: "MpAdminForm"
    }, m("div", {
      className: "MpAdminForm-head"
    }, m("h3", null, m("i", {
      className: "fas fa-user-plus"
    }), " ", this.t('manual_title') || 'Cadastrar cliente existente'), m("button", {
      type: "button",
      className: "MpAdminForm-close",
      onclick: () => {
        this.showForm = false;
      }
    }, m("i", {
      className: "fas fa-times"
    }))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "1"), this.t('manual_section_user') || 'Cliente'), m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('manual_field_user') || 'Buscar cliente (username ou email)'), this.draft.user_id ? m("div", {
      className: "MarketplaceAdmin-pickedUser"
    }, m("i", {
      className: "fas fa-check-circle"
    }), m("strong", null, this.draft.user_label), m("button", {
      type: "button",
      className: "Button Button--link",
      onclick: () => {
        this.draft.user_id = 0;
        this.draft.user_label = '';
      }
    }, m("i", {
      className: "fas fa-times"
    }), " ", this.t('change') || 'Trocar')) : m('[', null, m("input", {
      className: "FormControl",
      placeholder: this.t('manual_placeholder_user') || 'Digite username ou email...',
      value: this.userSearch,
      oninput: e => {
        this.userSearch = e.target.value;
        if (this.userSearchTimer) clearTimeout(this.userSearchTimer);
        this.userSearchTimer = setTimeout(() => this.searchUsers(), 250);
      }
    }), this.userOpts.length > 0 && m("ul", {
      className: "MarketplaceAdmin-userResults"
    }, this.userOpts.map(u => m("li", {
      key: u.id,
      onclick: () => {
        this.draft.user_id = u.id;
        this.draft.user_label = "".concat(u.username, " (").concat(u.email, ")");
        this.userOpts = [];
        this.userSearch = '';
        m.redraw();
      }
    }, m("strong", null, u.username), m("small", null, u.email)))), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('manual_hint_user') || 'O cliente precisa ter conta no fórum. Para criar conta primeiro, vá em Usuários do Flarum.')))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "2"), this.t('manual_section_product') || 'Produto e cobrança'), m("div", {
      className: "MpAdminForm-row MpAdminForm-row--2col"
    }, m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('manual_field_product') || 'Produto (assinatura)'), m("select", {
      className: "FormControl",
      value: this.draft.product_id,
      onchange: e => {
        this.draft.product_id = Number(e.target.value);
      }
    }, [m("option", {
      key: "__static",
      value: 0
    }, this.t('manual_pick_product') || '- escolha um produto -'), ...this.productOpts.map(p => m("option", {
      key: p.id,
      value: p.id
    }, p.name, " (", p.billing_cycle === 'yearly' ? 'Anual' : 'Mensal', ")"))]), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('manual_hint_product') || 'Apenas produtos com billing_cycle = monthly ou yearly aparecem aqui.')), m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('manual_field_status') || 'Status'), m("select", {
      className: "FormControl",
      value: this.draft.status,
      onchange: e => {
        this.draft.status = e.target.value;
      }
    }, m("option", {
      value: "active"
    }, this.t('status_active')), m("option", {
      value: "trialing"
    }, this.t('status_trialing')), m("option", {
      value: "past_due"
    }, this.t('status_past_due')), m("option", {
      value: "canceled"
    }, this.t('status_cancelled'))), m("small", {
      className: "MpAdminForm-hint"
    }, this.t('manual_hint_status') || 'Use "active" para clientes que estão pagando agora.')))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "3"), this.t('manual_section_period') || 'Período', m("small", {
      className: "MpAdminForm-legendHint"
    }, this.t('manual_period_hint') || '(deixe vazio para auto-calcular)')), m("div", {
      className: "MpAdminForm-row MpAdminForm-row--2col"
    }, m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('manual_field_started') || 'Início da assinatura'), m("input", {
      className: "FormControl",
      type: "datetime-local",
      value: this.draft.started_at,
      oninput: e => {
        this.draft.started_at = e.target.value;
      }
    }), m("small", {
      className: "MpAdminForm-hint"
    }, this.t('manual_hint_started') || 'Vazio = agora.')), m("div", {
      className: "MpAdminForm-field"
    }, m("label", null, this.t('manual_field_period_end') || 'Próxima renovação'), m("input", {
      className: "FormControl",
      type: "datetime-local",
      value: this.draft.current_period_end,
      oninput: e => {
        this.draft.current_period_end = e.target.value;
      }
    }), m("small", {
      className: "MpAdminForm-hint"
    }, this.t('manual_hint_period_end') || 'Vazio = +1 mês ou +1 ano (conforme o cycle do produto).')))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "4"), this.t('manual_section_stripe') || 'Stripe'), m("div", {
      className: "MpAdminForm-field MpAdminForm-field--check"
    }, m("label", {
      className: "MpAdminForm-checkLabel"
    }, m("input", {
      type: "checkbox",
      checked: this.draft.sync_stripe,
      onchange: e => {
        this.draft.sync_stripe = e.target.checked;
      }
    }), m("strong", null, this.t('manual_field_sync_stripe') || 'Criar assinatura no Stripe automaticamente')), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('manual_hint_sync_stripe') || 'Cria/encontra o Customer pelo e-mail do cliente e abre uma Subscription no Stripe vinculada ao stripe_price_id do produto. Se desligar, a assinatura fica somente local - você gerencia cobranças por fora.')), m("div", {
      className: "MpAdminForm-field MpAdminForm-field--check",
      style: 'opacity:' + (this.draft.sync_stripe ? '1' : '0.5')
    }, m("label", {
      className: "MpAdminForm-checkLabel"
    }, m("input", {
      type: "checkbox",
      disabled: !this.draft.sync_stripe,
      checked: this.draft.charge_next_cycle_only,
      onchange: e => {
        this.draft.charge_next_cycle_only = e.target.checked;
      }
    }), m("strong", null, this.t('manual_field_charge_next') || 'Cobrar apenas no próximo ciclo')), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('manual_hint_charge_next') || 'Recomendado para clientes legados. Stripe cria a sub em estado "trialing" até a próxima renovação - ZERO cobrança imediata. Na data de renovação o cliente é cobrado normalmente. Se desmarcar, Stripe vai tentar cobrar agora (precisa de método de pagamento já vinculado ao Customer).'))), m("fieldset", {
      className: "MpAdminForm-section"
    }, m("legend", null, m("span", {
      className: "MpAdminForm-num"
    }, "5"), this.t('manual_section_email') || 'Notificação ao cliente'), m("div", {
      className: "MpAdminForm-field MpAdminForm-field--check"
    }, m("label", {
      className: "MpAdminForm-checkLabel"
    }, m("input", {
      type: "checkbox",
      checked: this.draft.send_email,
      onchange: e => {
        this.draft.send_email = e.target.checked;
      }
    }), m("strong", null, this.t('manual_field_send_email') || 'Enviar e-mail informativo ao cliente')), m("small", {
      className: "MpAdminForm-hint"
    }, m("i", {
      className: "fas fa-info-circle"
    }), this.t('manual_hint_send_email') || 'Avisa o cliente que a assinatura foi cadastrada, com produto, status e próxima renovação. Útil ao migrar clientes legados.'))), m("div", {
      className: "MpAdminForm-foot"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button",
      onclick: () => {
        this.showForm = false;
      },
      disabled: this.saving
    }, this.t('cancel') || 'Cancelar'), m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      loading: this.saving,
      onclick: () => this.saveManual()
    }, m("i", {
      className: "fas fa-check"
    }), " ", this.t('manual_save') || 'Cadastrar assinatura')));
  }
  async cancel(sub, mode) {
    const ok = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
      title: this.t('cancel_title') || 'Cancelar assinatura',
      message: mode === 'now' ? this.t('confirm_cancel_now') : this.t('confirm_cancel_eop'),
      confirmLabel: this.t('cancel_action') || 'Cancelar',
      danger: mode === 'now'
    });
    if (!ok) return;
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('DELETE', "/marketplace/admin/subscriptions/".concat(sub.id), {
        mode
      });
      Object.assign(sub, r.data);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t('cancelled'));
    } catch (_unused3) {
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t('cancel_error'));
    }
    m.redraw();
  }
  /**
   * Reativa uma assinatura. Dois fluxos:
   *  - **Resume**: sub ativa com cancelamento agendado → desfaz o flag.
   *  - **Resurrect**: sub cancelada/expirada → CRIA NOVA sub no Stripe.
   *    Confirmação extra porque pode haver cobrança imediata.
   */
  async reactivate(sub) {
    if (this.reactivating !== null) return;
    const isTerminal = ['cancelled', 'canceled', 'incomplete_expired', 'unpaid'].includes(sub.status);
    const firstOk = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
      title: isTerminal ? this.t('confirm_resurrect_title') || 'Recriar assinatura no Stripe' : this.t('confirm_reactivate_title') || 'Reativar assinatura',
      message: isTerminal ? this.t('confirm_resurrect') || 'A assinatura está CANCELADA. Reativar vai criar uma NOVA assinatura no Stripe vinculada ao mesmo cliente. Isso pode gerar cobrança imediata se houver cartão salvo. Continuar?' : this.t('confirm_reactivate') || 'Reativar a assinatura? O cancelamento agendado será desfeito e ela volta a renovar no fim do ciclo atual.',
      confirmLabel: isTerminal ? 'Recriar' : 'Reativar',
      danger: isTerminal
    });
    if (!firstOk) return;
    let body = {};
    if (isTerminal) {
      const wantTrial = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
        title: this.t('confirm_resurrect_trial_title') || 'Período de graça?',
        message: this.t('confirm_resurrect_trial') || 'Definir um período de graça antes da primeira cobrança? Confirmar = sim (você informará a data); Cancelar = cobrar agora se houver cartão.',
        confirmLabel: this.t('confirm_resurrect_trial_yes') || 'Definir graça',
        cancelLabel: this.t('confirm_resurrect_trial_no') || 'Cobrar agora'
      });
      if (wantTrial) {
        const days = window.prompt(this.t('confirm_resurrect_days') || 'Quantos dias de graça antes da primeira cobrança? (1-90)', '7');
        const n = Math.max(1, Math.min(90, Number(days) || 0));
        if (n > 0) {
          body.trial_end = Math.floor(Date.now() / 1000) + n * 86400;
        }
      }
      const finalOk = await (0,_common_components_confirmAsync__WEBPACK_IMPORTED_MODULE_5__.confirmAsync)({
        title: this.t('confirm_resurrect_final_title') || 'Confirmar recriação',
        message: this.t('confirm_resurrect_final') || 'Última confirmação: criar nova assinatura Stripe agora? Esta ação substitui o registro Stripe antigo e pode cobrar o cliente.',
        confirmLabel: this.t('confirm_resurrect_final_action') || 'Criar agora',
        danger: true
      });
      if (!finalOk) return;
    }
    this.reactivating = sub.id;
    m.redraw();
    try {
      const r = await (0,_common_utils_api__WEBPACK_IMPORTED_MODULE_4__.api)('POST', "/marketplace/admin/subscriptions/".concat(sub.id, "/reactivate"), body);
      Object.assign(sub, r.data);
      const successKey = r.data.mode === 'resurrected' ? 'resurrected' : 'reactivated';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'success'
      }, this.t(successKey) || 'Assinatura reativada');
    } catch (e) {
      var _e$response$error2, _e$response2;
      const code = (_e$response$error2 = e == null || (_e$response2 = e.response) == null ? void 0 : _e$response2.error) != null ? _e$response$error2 : 'reactivate_error';
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_1___default().alerts.show({
        type: 'error'
      }, this.t(code) || this.t('reactivate_error') || 'Não foi possível reativar');
    } finally {
      this.reactivating = null;
      m.redraw();
    }
  }
  view() {
    return m('[', null, m("div", {
      className: "MarketplaceAdmin-header"
    }, m("h2", null, this.t('title')), m("div", {
      className: "MarketplaceAdmin-actions"
    }, m((flarum_common_components_Button__WEBPACK_IMPORTED_MODULE_3___default()), {
      className: "Button Button--primary",
      onclick: () => {
        this.showForm = !this.showForm;
        if (this.showForm) this.draft = this.emptyDraft();
      }
    }, m("i", {
      className: 'fas ' + (this.showForm ? 'fa-times' : 'fa-user-plus')
    }), ' ', this.showForm ? this.t('cancel') || 'Cancelar' : this.t('register_existing') || 'Cadastrar cliente existente'), m("select", {
      className: "FormControl",
      value: this.status,
      onchange: e => {
        this.status = e.target.value;
        this.load();
      }
    }, m("option", {
      value: ""
    }, this.t('all_statuses')), m("option", {
      value: "active"
    }, this.t('status_active')), m("option", {
      value: "trialing"
    }, this.t('status_trialing')), m("option", {
      value: "past_due"
    }, this.t('status_past_due')), m("option", {
      value: "cancelled"
    }, this.t('status_cancelled')), m("option", {
      value: "incomplete"
    }, this.t('status_incomplete')), m("option", {
      value: "unpaid"
    }, this.t('status_unpaid'))), m("input", {
      className: "FormControl",
      placeholder: this.t('search'),
      value: this.search,
      oninput: e => {
        this.search = e.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.load(), 250);
      },
      onkeydown: e => {
        if (e.key === 'Enter') {
          clearTimeout(this.searchTimer);
          this.load();
        }
      }
    }))), this.showForm && this.renderManualForm(), this.loading ? m(_common_components_Skeleton__WEBPACK_IMPORTED_MODULE_2__["default"], {
      variant: "table",
      rows: 5
    }) : this.subs.length === 0 ? m("p", {
      className: "helpText"
    }, "\u2014") : m("table", {
      className: "MarketplaceAdmin-table"
    }, m("thead", null, m("tr", null, m("th", null, "#"), m("th", null, this.t('user')), m("th", null, this.t('product')), m("th", null, this.t('cycle')), m("th", null, this.t('status')), m("th", null, this.t('renews_at')), m("th", null))), m("tbody", null, this.subs.map(s => m("tr", {
      key: s.id
    }, m("td", null, s.id), m("td", null, m("strong", null, s.username), m("br", null), m("small", {
      style: {
        color: 'var(--mp-muted)'
      }
    }, s.email)), m("td", null, m("strong", null, s.product_name), s.package_name && m('[', null, m("br", null), m("code", {
      style: {
        fontSize: 11
      }
    }, s.package_name))), m("td", null, s.billing_cycle), m("td", null, m("span", {
      className: "MarketplaceBadge MarketplaceBadge--".concat(this.statusClass(s.status))
    }, s.status), s.cancel_at_period_end && m('[', null, m("br", null), m("small", {
      style: {
        color: 'var(--mp-warning)'
      }
    }, this.t('ends_after_period')))), m("td", null, s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : '-'), m("td", null, ['active', 'trialing', 'past_due'].includes(s.status) && s.cancel_at_period_end && m("button", {
      className: "Button Button--text",
      disabled: this.reactivating === s.id,
      onclick: () => this.reactivate(s),
      style: {
        color: 'var(--mp-success)'
      },
      title: this.t('reactivate_resume_title') || 'Desfazer cancelamento agendado'
    }, m("i", {
      className: this.reactivating === s.id ? 'fas fa-circle-notch fa-spin' : 'fas fa-redo'
    }), ' ', this.t('reactivate') || 'Reativar'), ['cancelled', 'canceled', 'incomplete_expired', 'unpaid'].includes(s.status) && m("button", {
      className: "Button Button--text",
      disabled: this.reactivating === s.id,
      onclick: () => this.reactivate(s),
      style: {
        color: 'var(--mp-warning)'
      },
      title: this.t('reactivate_resurrect_title') || 'Criar nova assinatura no Stripe vinculada ao mesmo cliente'
    }, m("i", {
      className: this.reactivating === s.id ? 'fas fa-circle-notch fa-spin' : 'fas fa-magic'
    }), ' ', this.t('resurrect') || 'Reativar (recriar)'), ['active', 'trialing', 'past_due'].includes(s.status) && !s.cancel_at_period_end && m("button", {
      className: "Button Button--text",
      onclick: () => this.cancel(s, 'end_of_period')
    }, m("i", {
      className: "fas fa-hourglass-end"
    }), " ", this.t('cancel_at_eop')), ['active', 'trialing', 'past_due'].includes(s.status) && m("button", {
      className: "Button Button--text",
      onclick: () => this.cancel(s, 'now'),
      style: {
        color: 'var(--mp-danger)'
      }
    }, m("i", {
      className: "fas fa-ban"
    }), " ", this.t('cancel_now'))))))));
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
      case 'cancelled':
      case 'canceled':
      case 'incomplete_expired':
        return 'cancelled';
      default:
        return 'disabled';
    }
  }
}
flarum.reg.add('ramon-marketplace', 'admin/components/views/SubscriptionsView', SubscriptionsView);

/***/ },

/***/ "./src/admin/hiddenTabs.ts"
/*!*********************************!*\
  !*** ./src/admin/hiddenTabs.ts ***!
  \*********************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   hiddenAdminTabs: () => (/* binding */ hiddenAdminTabs)
/* harmony export */ });
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_0__);


/**
 * Abas do admin que somem quando o recurso correspondente está DESLIGADO nas
 * Configurações — mesma ideia do kill-switch de vendedores: não poluir o painel
 * com features que o operador não ativou. Usado pelo {@link AdminNav} (esconde
 * a aba do nav) e pelo MarketplaceAdminPage (acesso direto via `?tab=` cai no
 * dashboard).
 *
 * `def` é o default do setting (registrado em extend.php): vendedores nascem
 * desligados ('0'), os demais recursos nascem ligados ('1').
 */
const FEATURE_TABS = [{
  key: 'sellers_enabled',
  def: '0',
  tabs: ['sellers', 'seller-reviews', 'payouts']
}, {
  key: 'course_enabled',
  def: '1',
  tabs: ['courses']
}, {
  key: 'book_enabled',
  def: '1',
  tabs: ['books']
}, {
  key: 'plans_enabled',
  def: '1',
  tabs: ['plans']
}, {
  key: 'composer_enabled',
  def: '1',
  tabs: ['packages', 'licenses']
}, {
  key: 'collections_enabled',
  def: '1',
  tabs: ['collections']
}, {
  key: 'giftcards_enabled',
  def: '1',
  tabs: ['gift-cards']
}];

/** Conjunto de abas (por slug) que devem ser escondidas no estado atual. */
function hiddenAdminTabs() {
  const hidden = new Set();
  for (const f of FEATURE_TABS) {
    var _app$data$settings;
    const raw = (_app$data$settings = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().data).settings) == null ? void 0 : _app$data$settings['marketplace.' + f.key];
    const on = (raw != null ? raw : f.def) === '1';
    if (!on) f.tabs.forEach(t => hidden.add(t));
  }
  return hidden;
}

/***/ },

/***/ "./src/admin/index.tsx"
/*!*****************************!*\
  !*** ./src/admin/index.tsx ***!
  \*****************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/admin/app */ "flarum/admin/app");
/* harmony import */ var flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_admin_app__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _components_MarketplaceAdminPage__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./components/MarketplaceAdminPage */ "./src/admin/components/MarketplaceAdminPage.tsx");



/**
 * Safety net global escopado para o marketplace. Só reage a promise rejections
 * cujo XHR/url claramente pertence à nossa API — sem isso, qualquer falha de
 * outra extensão chega aqui e aparece como "alert do marketplace".
 */
if (typeof window !== 'undefined' && !window.__mpUnhandledHookedAdmin) {
  window.__mpUnhandledHookedAdmin = true;
  window.addEventListener('unhandledrejection', event => {
    var _ref, _reason$options$url, _reason$options, _reason$xhr, _reason$status, _reason$response, _app$alerts;
    const reason = event.reason;
    const url = (_ref = (_reason$options$url = reason == null || (_reason$options = reason.options) == null ? void 0 : _reason$options.url) != null ? _reason$options$url : reason == null || (_reason$xhr = reason.xhr) == null ? void 0 : _reason$xhr.responseURL) != null ? _ref : '';
    if (!url || url.indexOf('/api/marketplace/') === -1) return;
    const status = (_reason$status = reason == null ? void 0 : reason.status) != null ? _reason$status : 0;
    console.error('[marketplace admin unhandledrejection]', {
      status,
      error: reason == null || (_reason$response = reason.response) == null ? void 0 : _reason$response.error,
      url,
      raw: reason
    });
    if ((flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default()) != null && (_app$alerts = (flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().alerts)) != null && _app$alerts.show && (flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default()) != null && (flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().translator)) {
      var _reason$response2;
      const code = (reason == null || (_reason$response2 = reason.response) == null ? void 0 : _reason$response2.error) || 'unhandled_promise';
      const msg = flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.lib.errors.' + code);
      flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().alerts.show({
        type: 'error',
        dismissible: true
      }, msg || 'Algo deu errado. Tente novamente.');
    }
  });
}
flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().initializers.add('ramon-marketplace', () => {
  // A permissão que habilita um membro a abrir loja aparece na grade
  // Administração → Permissões (coluna "Criar"); a loja só fica pública
  // após aprovação do admin na aba Vendedores.
  flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().registry.for('ramon-marketplace').registerPage(_components_MarketplaceAdminPage__WEBPACK_IMPORTED_MODULE_1__["default"]).registerPermission({
    icon: 'fas fa-store',
    label: flarum_admin_app__WEBPACK_IMPORTED_MODULE_0___default().translator.trans('ramon-marketplace.admin.permissions.sell'),
    permission: 'marketplace.sell'
  }, 'start', 95);
});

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

/***/ "./src/common/components/EmptyState.tsx"
/*!**********************************************!*\
  !*** ./src/common/components/EmptyState.tsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ EmptyState)
/* harmony export */ });
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_0__);

/**
 * Empty state — usado quando uma listagem vem vazia. Ícone + título +
 * descrição + CTA opcional. Mais informativo que apenas "Nenhum registro".
 */
class EmptyState extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_0___default()) {
  view() {
    return m("div", {
      className: "MarketplaceEmptyState"
    }, m("div", {
      className: "MarketplaceEmptyState-icon"
    }, m("i", {
      className: "fas ".concat(this.attrs.icon || 'fa-inbox')
    })), m("h3", {
      className: "MarketplaceEmptyState-title"
    }, this.attrs.title), this.attrs.description && m("p", {
      className: "MarketplaceEmptyState-description"
    }, this.attrs.description), this.attrs.cta && m("button", {
      type: "button",
      className: "Button Button--primary MarketplaceEmptyState-cta",
      onclick: this.attrs.cta.onclick
    }, this.attrs.cta.icon && m("i", {
      className: "fas ".concat(this.attrs.cta.icon)
    }), this.attrs.cta.label));
  }
}
flarum.reg.add('ramon-marketplace', 'common/components/EmptyState', EmptyState);

/***/ },

/***/ "./src/common/components/Skeleton.tsx"
/*!********************************************!*\
  !*** ./src/common/components/Skeleton.tsx ***!
  \********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ Skeleton)
/* harmony export */ });
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! flarum/common/Component */ "flarum/common/Component");
/* harmony import */ var flarum_common_Component__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(flarum_common_Component__WEBPACK_IMPORTED_MODULE_0__);


/**
 * Loading skeleton — bloco placeholder com animação shimmer. Substitui
 * o texto "Loading..." plano que aparecia em todas as views.
 */

class Skeleton extends (flarum_common_Component__WEBPACK_IMPORTED_MODULE_0___default()) {
  view() {
    var _this$attrs$rows, _this$attrs$variant;
    const rows = (_this$attrs$rows = this.attrs.rows) != null ? _this$attrs$rows : 4;
    const variant = (_this$attrs$variant = this.attrs.variant) != null ? _this$attrs$variant : 'list';
    if (variant === 'card') {
      return m("div", {
        className: "MarketplaceSkeleton MarketplaceSkeleton--card"
      }, m("div", {
        className: "MarketplaceSkeleton-block",
        style: {
          height: '160px'
        }
      }), m("div", {
        className: "MarketplaceSkeleton-block",
        style: {
          width: '60%',
          height: '18px',
          marginTop: '12px'
        }
      }), m("div", {
        className: "MarketplaceSkeleton-block",
        style: {
          width: '40%',
          height: '14px',
          marginTop: '8px'
        }
      }));
    }
    if (variant === 'table') {
      return m("div", {
        className: "MarketplaceSkeleton MarketplaceSkeleton--table"
      }, m("div", {
        className: "MarketplaceSkeleton-row MarketplaceSkeleton-row--head"
      }, [1, 2, 3, 4].map(i => m("div", {
        key: i,
        className: "MarketplaceSkeleton-block",
        style: {
          width: "".concat(15 + i * 12, "%"),
          height: '12px'
        }
      }))), Array.from({
        length: rows
      }).map((_, i) => m("div", {
        key: i,
        className: "MarketplaceSkeleton-row"
      }, [1, 2, 3, 4].map(j => m("div", {
        key: j,
        className: "MarketplaceSkeleton-block",
        style: {
          width: "".concat(15 + j * 12, "%"),
          height: '14px'
        }
      })))));
    }
    if (variant === 'form') {
      return m("div", {
        className: "MarketplaceSkeleton MarketplaceSkeleton--form"
      }, Array.from({
        length: rows
      }).map((_, i) => m("div", {
        key: i,
        className: "MarketplaceSkeleton-formGroup"
      }, m("div", {
        className: "MarketplaceSkeleton-block",
        style: {
          width: '120px',
          height: '12px'
        }
      }), m("div", {
        className: "MarketplaceSkeleton-block",
        style: {
          width: '100%',
          height: '36px',
          marginTop: '6px'
        }
      }))));
    }
    return m("div", {
      className: "MarketplaceSkeleton MarketplaceSkeleton--list",
      style: {
        width: this.attrs.width || '100%'
      }
    }, Array.from({
      length: rows
    }).map((_, i) => m("div", {
      key: i,
      className: "MarketplaceSkeleton-block",
      style: {
        height: '14px',
        marginTop: i ? '12px' : 0,
        width: i === rows - 1 ? '60%' : '100%'
      }
    })));
  }
}
flarum.reg.add('ramon-marketplace', 'common/components/Skeleton', Skeleton);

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

/***/ "flarum/admin/app"
/*!******************************************************!*\
  !*** external "flarum.reg.get('core', 'admin/app')" ***!
  \******************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'admin/app');

/***/ },

/***/ "flarum/admin/components/ExtensionPage"
/*!***************************************************************************!*\
  !*** external "flarum.reg.get('core', 'admin/components/ExtensionPage')" ***!
  \***************************************************************************/
(module) {

"use strict";
module.exports = flarum.reg.get('core', 'admin/components/ExtensionPage');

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

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/iterableToArray.js"
/*!*************************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/iterableToArray.js ***!
  \*************************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _iterableToArray)
/* harmony export */ });
function _iterableToArray(r) {
  if ("undefined" != typeof Symbol && null != r[Symbol.iterator] || null != r["@@iterator"]) return Array.from(r);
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

/***/ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toArray.js"
/*!*****************************************************************************************************!*\
  !*** ./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/toArray.js ***!
  \*****************************************************************************************************/
(__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) {

"use strict";
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (/* binding */ _toArray)
/* harmony export */ });
/* harmony import */ var _arrayWithHoles_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./arrayWithHoles.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/arrayWithHoles.js");
/* harmony import */ var _iterableToArray_js__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./iterableToArray.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/iterableToArray.js");
/* harmony import */ var _unsupportedIterableToArray_js__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./unsupportedIterableToArray.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/unsupportedIterableToArray.js");
/* harmony import */ var _nonIterableRest_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./nonIterableRest.js */ "./node_modules/.pnpm/@babel+runtime@7.29.7/node_modules/@babel/runtime/helpers/esm/nonIterableRest.js");




function _toArray(r) {
  return (0,_arrayWithHoles_js__WEBPACK_IMPORTED_MODULE_0__["default"])(r) || (0,_iterableToArray_js__WEBPACK_IMPORTED_MODULE_1__["default"])(r) || (0,_unsupportedIterableToArray_js__WEBPACK_IMPORTED_MODULE_2__["default"])(r) || (0,_nonIterableRest_js__WEBPACK_IMPORTED_MODULE_3__["default"])();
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
  !*** ./admin.js ***!
  \******************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _src_admin__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./src/admin */ "./src/admin/index.tsx");

})();

module.exports = __webpack_exports__;
/******/ })()
;
//# sourceMappingURL=admin.js.map