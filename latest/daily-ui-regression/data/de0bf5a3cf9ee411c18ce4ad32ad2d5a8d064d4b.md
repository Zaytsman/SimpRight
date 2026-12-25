# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/cart/checkout-cart-review.spec.ts >> @cart - Checkout cart review >> UI-052: A visitor with no cart sees the empty cart message
- Location: tests/ui/cart/checkout-cart-review.spec.ts:177:3

# Error details

```
Error: The empty cart message is visible

expect(locator).toBeVisible() failed

Locator: locator('app-cart').locator('p')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - The empty cart message is visible locator('app-cart').locator('p') with timeout 10000ms
  - waiting for locator('app-cart').locator('p')

```

```yaml
- text: View the
- link "Documentation":
  - /url: https://testsmith-io.github.io/practice-software-testing/#/
- text: for this application. Practice Black Box Testing & Bug Hunting
- button "Testing Guide"
- button "🐛 Bug Hunting"
- navigation:
  - link "Practice Software Testing - Toolshop":
    - /url: /
    - img
  - menubar "Main menu":
    - menuitem "Home":
      - link "Home":
        - /url: /
    - menuitem "Categories":
      - button "Categories"
    - menuitem "Contact":
      - link "Contact":
        - /url: /contact
  - button "Select language": EN
- list:
  - listitem: Cart 1
  - listitem: Sign in 2
  - listitem: Billing Address 3
  - listitem: Payment 4
- contentinfo:
  - text: Learn & Explore
  - link "Learn Test Automation Hands-on courses for Playwright, Robot Framework, APIs and more":
    - /url: https://onlinecourses.testsmith.io
  - link "API Spector Open-source API testing, mocking and contract testing":
    - /url: https://api-spector.dev
  - link "GitHub Source code, issues and contributions":
    - /url: https://github.com/testsmith-io/practice-software-testing
  - text: This is a DEMO application, used for software testing training purpose. |
  - link "Privacy Policy":
    - /url: /privacy
  - text: "| Banner photo by"
  - link "Barn Images":
    - /url: https://unsplash.com/@barnimages
  - text: "on"
  - link "Unsplash":
    - /url: https://unsplash.com/photos/t5YUoHW6zRo
  - text: . v2.5 | Built 2026-12-22 | Angular 20.0.5
- button "Open chat":
  - img
- button "Show live shop activity"
```

# Test source

```ts
  88  | 
  89  |       await test.step('Verify the line total equals 3 × the unit price.', async () => {
  90  |         await expect(line.lineTotal, `The line total is 3 × ${unitPrice}`).toHaveText(usd(3 * unitPrice));
  91  |       });
  92  | 
  93  |       await test.step('Verify the cart total equals 3 × the unit price.', async () => {
  94  |         await expect(cartPage.cartTotal, `The cart total is 3 × ${unitPrice}`).toHaveText(usd(3 * unitPrice));
  95  |       });
  96  |     });
  97  | 
  98  |     test('UI-053: Deleting the last line shows the empty cart message', async ({ cartPage, visitorCart }) => {
  99  |       test.fail(true, 'Known issue BUG-050: The Cart step of the checkout says "The cart is empty. Nothing to display." instead of "Your shopping cart is empty" after the last line is deleted.');
  100 | 
  101 |       await test.step('Open the checkout page.', async () => {
  102 |         await cartPage.open();
  103 |       });
  104 | 
  105 |       await test.step('Click the delete button on the line.', async () => {
  106 |         await cartPage.line(visitorCart.product.name).delete();
  107 |       });
  108 | 
  109 |       await test.step('Verify the message "Your shopping cart is empty" is shown.', async () => {
  110 |         await expect(cartPage.emptyCartMessage, 'The empty cart message is visible').toBeVisible();
  111 |         await expect(cartPage.emptyCartMessage, 'The empty cart message is shown').toHaveText('Your shopping cart is empty');
  112 |       });
  113 | 
  114 |       await test.step('Verify the button "Proceed to checkout" is not shown.', async () => {
  115 |         await expect(cartPage.proceedToCheckoutButton, 'No "Proceed to checkout" for an empty cart').toBeHidden();
  116 |       });
  117 |     });
  118 | 
  119 |     test('UI-054: "Proceed to checkout" leads to the sign-in step', { tag: '@smoke' }, async ({ cartPage }) => {
  120 |       await test.step('Open the checkout page.', async () => {
  121 |         await cartPage.open();
  122 |       });
  123 | 
  124 |       await test.step('Click "Proceed to checkout".', async () => {
  125 |         await cartPage.proceed();
  126 |       });
  127 | 
  128 |       await test.step('Verify the "Sign in" step is shown.', async () => {
  129 |         // Approved reading: the wizard marks "Sign in" as the current step, and that step's content is visible.
  130 |         await expect(cartPage.currentStep, 'The wizard marks "Sign in" as the current step').toHaveText('Sign in');
  131 |         await expect(cartPage.signInStep.panel, 'The Sign in step is visible').toBeVisible();
  132 |       });
  133 |     });
  134 |   });
  135 | 
  136 |   test('UI-051: Deleting a line removes it and recalculates the cart total', async ({
  137 |     page,
  138 |     cartPage,
  139 |     productsService,
  140 |     cartsService,
  141 |     cleanup,
  142 |   }) => {
  143 |     const firstProduct = TestConstants.products.inStockProduct;
  144 |     const secondProduct = 'Hammer';
  145 | 
  146 |     // Precondition: Two products that are in stock, neither with a CO2 rating A or B, are in the cart, one line each.
  147 |     // Neither is a rental (no combined discount), and the cart has no location (no location discount).
  148 |     const { products } = await putProductsInCart(page, productsService, cartsService, cleanup, [
  149 |       { name: firstProduct },
  150 |       { name: secondProduct },
  151 |     ]);
  152 |     assertNoEcoRating(products);
  153 | 
  154 |     await test.step('Open the checkout page.', async () => {
  155 |       await cartPage.open();
  156 |     });
  157 | 
  158 |     await test.step('Click the delete button on the line of the first product.', async () => {
  159 |       await cartPage.line(firstProduct).delete();
  160 |     });
  161 | 
  162 |     await test.step('Verify the line of the first product is no longer shown.', async () => {
  163 |       await expect(cartPage.line(firstProduct).row, 'The first product\'s line is gone').toBeHidden();
  164 |     });
  165 | 
  166 |     await test.step('Verify the cart has one line: the second product.', async () => {
  167 |       const titles = (await cartPage.getLines()).map((line) => line.title);
  168 |       expect(titles, 'Only the second product\'s line is left').toEqual([secondProduct]);
  169 |     });
  170 | 
  171 |     await test.step('Verify the cart total equals the remaining line\'s total.', async () => {
  172 |       const remaining = await cartPage.line(secondProduct).getLineTotal();
  173 |       expect(await cartPage.getTotal(), `The cart total is the remaining line's total, ${remaining}`).toBeCloseTo(remaining, 2);
  174 |     });
  175 |   });
  176 | 
  177 |   test('UI-052: A visitor with no cart sees the empty cart message', async ({ cartPage }) => {
  178 |     test.fail(true, 'Known issue BUG-049: The Cart step of the checkout shows nothing (no message, table or button) for a visitor without a cart, instead of "Your shopping cart is empty".');
  179 | 
  180 |     // Precondition: No cart exists yet: nothing has been added to a cart in this session. Nothing to set up: every test
  181 |     // gets a new browser context, and the app keeps the cart id only in that context's sessionStorage.
  182 | 
  183 |     await test.step('Open the checkout page.', async () => {
  184 |       await cartPage.openWithoutCart();
  185 |     });
  186 | 
  187 |     await test.step('Verify the message "Your shopping cart is empty" is shown.', async () => {
> 188 |       await expect(cartPage.emptyCartMessage, 'The empty cart message is visible').toBeVisible();
      |                                                                                    ^ Error: The empty cart message is visible
  189 |       await expect(cartPage.emptyCartMessage, 'The empty cart message is shown').toHaveText('Your shopping cart is empty');
  190 |     });
  191 |   });
  192 | 
  193 |   test('UI-055: A discounted line shows the badge, the original price and the discounted price', async ({
  194 |     page,
  195 |     cartPage,
  196 |     productsService,
  197 |     cartsService,
  198 |     cleanup,
  199 |   }) => {
  200 |     // Precondition: The customer's location is Amsterdam, and a product with a location offer is added to the cart.
  201 |     // The location is set in the browser and given to the new cart, as the app does; the API then gives the line 20% off.
  202 |     const { product } = await putProductInCart(page, productsService, cartsService, cleanup, TestConstants.products.locationOfferProduct, 1, {
  203 |       location: AMSTERDAM,
  204 |     });
  205 |     const line = cartPage.line(product.name);
  206 | 
  207 |     await test.step('Open the checkout page.', async () => {
  208 |       await cartPage.open();
  209 |     });
  210 | 
  211 |     await test.step('Verify the discount badge "-20%" is shown next to the product name.', async () => {
  212 |       // The badge is looked up inside the product name's element, right after the name.
  213 |       await expect(line.discountBadge, 'The discount badge is visible next to the name').toBeVisible();
  214 |       await expect(line.discountBadge, 'The badge shows the discount').toHaveText('-20%');
  215 |     });
  216 | 
  217 |     // Approved reading: the Price column's unit prices (the line total's struck-through and discounted amounts aren't checked).
  218 |     await test.step('Verify the original price is shown struck through.', async () => {
  219 |       await expect(line.unitPrice, 'The original price is visible').toBeVisible();
  220 |       await expect(line.unitPrice, 'The original price is the product\'s price').toHaveText(usd(product.price));
  221 |       await expect(line.unitPrice, 'The original price is struck through').toHaveCSS('text-decoration-line', 'line-through');
  222 |     });
  223 | 
  224 |     await test.step('Verify the discounted price is shown, equal to 80% of the original price.', async () => {
  225 |       await expect(line.offerPrice, 'The discounted price is visible').toBeVisible();
  226 |       expect(await line.getOfferPrice(), `The discounted price is 80% of ${product.price}`).toBeCloseTo(product.price * 0.8, 2);
  227 |     });
  228 |   });
  229 | 
  230 |   test.describe(() => {
  231 |     // Precondition: A rental product and a product that is not a rental are in the cart; neither has a discount or a
  232 |     // CO2 rating A or B. The fixture also opens the home page first; the steps then open the checkout page.
  233 |     const test = openHomePageWithRentalAndProductInCartTest;
  234 | 
  235 |     test('UI-056: A cart with a rental and a non-rental item shows the subtotal, the 15% discount and the total', async ({ cartPage }) => {
  236 |       let subtotal: number;
  237 |       let discount: number;
  238 | 
  239 |       await test.step('Open the checkout page.', async () => {
  240 |         await cartPage.open();
  241 |       });
  242 | 
  243 |       await test.step('Verify the "Subtotal" equals the sum of the line totals.', async () => {
  244 |         await expect(cartPage.subtotal, 'The subtotal is visible').toBeVisible();
  245 |         const lineTotals = await cartPage.getLineTotals();
  246 |         const sum = lineTotals.reduce((total, amount) => total + amount, 0);
  247 |         subtotal = await cartPage.getSubtotal();
  248 |         expect(subtotal, `The subtotal is the sum of the line totals ${JSON.stringify(lineTotals)}`).toBeCloseTo(sum, 2);
  249 |       });
  250 | 
  251 |       await test.step('Verify the row "Discount (15%)" shows 15% of the subtotal.', async () => {
  252 |         await expect(cartPage.discountRow, 'The discount row is visible').toBeVisible();
  253 |         await expect(cartPage.discountRow, 'The row is labelled "Discount (15%)"').toContainText('Discount (15%)');
  254 |         discount = await cartPage.getDiscount();
  255 |         expect(discount, `The discount is 15% of the subtotal ${subtotal}`).toBeCloseTo(subtotal * 0.15, 2);
  256 |       });
  257 | 
  258 |       await test.step('Verify the "Total" equals the subtotal minus the discount.', async () => {
  259 |         expect(await cartPage.getTotal(), `The total is ${subtotal} - ${discount}`).toBeCloseTo(subtotal - discount, 2);
  260 |       });
  261 |     });
  262 | 
  263 |     test('UI-057: Deleting the rental line removes the combined discount', async ({ cartPage, rentalAndProductCart }) => {
  264 |       const { rental, product } = rentalAndProductCart;
  265 | 
  266 |       await test.step('Open the checkout page.', async () => {
  267 |         await cartPage.open();
  268 |       });
  269 | 
  270 |       await test.step('Click the delete button on the line of the rental product.', async () => {
  271 |         await cartPage.line(rental.name).delete();
  272 |       });
  273 | 
  274 |       await test.step('Verify the "Subtotal" row is no longer shown.', async () => {
  275 |         await expect(cartPage.subtotalRow, 'The Subtotal row is gone').toBeHidden();
  276 |       });
  277 | 
  278 |       await test.step('Verify the "Discount (15%)" row is no longer shown.', async () => {
  279 |         await expect(cartPage.discountRow, 'The Discount (15%) row is gone').toBeHidden();
  280 |       });
  281 | 
  282 |       await test.step('Verify the total equals the remaining line\'s total.', async () => {
  283 |         const remaining = await cartPage.line(product.name).getLineTotal();
  284 |         expect(await cartPage.getTotal(), `The total is the remaining line's total, ${remaining}`).toBeCloseTo(remaining, 2);
  285 |       });
  286 |     });
  287 | 
  288 |     test('UI-084: A rental line in the checkout cart is marked "This is a rental item"', async ({ cartPage, rentalAndProductCart }) => {
```