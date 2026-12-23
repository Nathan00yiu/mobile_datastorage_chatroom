import { expect, test, type Page } from '@playwright/test';

async function enterLocalVault(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue Local-Only' }).click();
  await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Rooms' }).getByText('Quick Notes')).toBeVisible();
}

async function createRoom(page: Page, name: string, description?: string) {
  await page.getByRole('button', { name: 'New chat room' }).click();
  await page.getByRole('textbox', { name: 'Room Name' }).fill(name);
  if (description) {
    await page.getByLabel('Description (optional)').fill(description);
  }
  await page.getByRole('button', { name: 'Create Room' }).click();
  await expect(page.getByRole('navigation', { name: 'Rooms' }).getByText(name)).toBeVisible();
}

async function sendMessage(page: Page, text: string) {
  const input = page.getByLabel('Message input');
  await input.fill(text);
  await page.getByRole('button', { name: 'Send entry' }).click();
  await expect(input).toHaveValue('');
}

test.describe('ChatVault E2E user flows', () => {
  test('creates rooms & sub-rooms, switches views, and persists across page refresh', async ({
    page,
  }) => {
    await enterLocalVault(page);

    // Create a top-level room
    await createRoom(page, 'Project Atlas', 'Architecture and milestones');
    await sendMessage(page, 'Kickoff note for Atlas #planning');
    await expect(page.locator('main').getByText('Kickoff note for Atlas #planning')).toBeVisible();

    // Create a nested Level 2 sub-room from the room header
    await page.getByRole('button', { name: 'Create sub-room' }).click();
    await page.getByRole('textbox', { name: 'Room Name' }).fill('Design Specs');
    await page.getByRole('button', { name: 'Create Room' }).click();
    await expect(page.locator('header').getByText('Design Specs')).toBeVisible();

    await sendMessage(page, 'Sub-room spec note #design');
    await expect(page.locator('main').getByText('Sub-room spec note #design')).toBeVisible();

    // Switch back to Quick Notes via sidebar
    await page.getByRole('navigation', { name: 'Rooms' }).getByText('Quick Notes').click();
    await expect(page.locator('main').getByText('Nothing saved here yet')).toBeVisible();

    // Switch to Settings modal and close it
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('button', { name: /Settings & Backups/i }).click();
    await expect(page.getByRole('dialog', { name: /Vault Settings/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close settings' }).click();
    await expect(page.getByRole('dialog', { name: /Vault Settings/i })).toBeHidden();

    // Full page refresh confirms local-first IndexedDB & localStorage persistence
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Rooms' }).getByText('Project Atlas')).toBeVisible();

    await page.getByRole('navigation', { name: 'Rooms' }).getByText('Project Atlas').click();
    await expect(page.locator('main').getByText('Kickoff note for Atlas #planning')).toBeVisible();

    // Toggle "View All Descendants" to confirm nested sub-room note is persisted & visible
    await page.getByRole('button', { name: 'View All Descendants' }).click();
    await expect(page.locator('main').getByText('Sub-room spec note #design')).toBeVisible();
  });

  test('adds, edits, stars, filters, and deletes items cleanly without XSS', async ({ page }) => {
    await enterLocalVault(page);
    await createRoom(page, 'Scratchpad');

    // Add a message with HTML/XSS-like characters and confirm it renders safely as text
    const xssPayload = 'Check <img src=x onerror=alert(1)> #safety';
    await sendMessage(page, xssPayload);
    const firstBubble = page.locator('.vault-bubble-container').first();
    await expect(firstBubble).toContainText(xssPayload);
    await expect(page.locator('main img[src="x"]')).toHaveCount(0);

    // Add a code snippet
    await page.getByRole('button', { name: 'Toggle code mode' }).click();
    await sendMessage(page, 'const vaultReady = true;');
    await expect(page.locator('main').getByText('const vaultReady = true;')).toBeVisible();

    // Filter by Code, then Starred, then All
    await page.locator('main').getByRole('button', { name: 'Code', exact: true }).click();
    await expect(page.locator('main').getByText('const vaultReady = true;')).toBeVisible();
    await expect(page.locator('main').getByText(xssPayload)).toHaveCount(0);

    await page.locator('main').getByRole('button', { name: 'All', exact: true }).click();
    await expect(page.locator('main').getByText(xssPayload)).toBeVisible();

    // Edit the first message
    const targetBubble = page.locator('.vault-bubble-container', { hasText: xssPayload });
    await targetBubble.hover();
    await targetBubble.getByRole('button', { name: 'Edit entry' }).click();
    const editBox = page.locator('main .vault-bubble-container textarea');
    await editBox.fill('Edited safe note #updated');
    await page.locator('main .vault-bubble-container').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('main').getByText('Edited safe note #updated')).toBeVisible();

    // Star the edited message and verify Starred filter
    const editedBubble = page.locator('.vault-bubble-container', {
      hasText: 'Edited safe note #updated',
    });
    await editedBubble.hover();
    await editedBubble.getByRole('button', { name: 'Star entry' }).click();

    await page.locator('main').getByRole('button', { name: 'Starred', exact: true }).click();
    await expect(page.locator('main').getByText('Edited safe note #updated')).toBeVisible();
    await expect(page.locator('main').getByText('const vaultReady = true;')).toHaveCount(0);

    // Delete the edited message via in-app ConfirmDialog (never browser confirm())
    await page.locator('main').getByRole('button', { name: 'All', exact: true }).click();
    const bubbleToDelete = page.locator('.vault-bubble-container', {
      hasText: 'Edited safe note #updated',
    });
    await bubbleToDelete.hover();
    await bubbleToDelete.getByRole('button', { name: 'Delete entry' }).click();

    const confirmDialog = page.getByRole('dialog', { name: 'Delete Message' });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.locator('main').getByText('Edited safe note #updated')).toHaveCount(0);

    // Refresh to verify edit/delete persisted
    await page.reload();
    await page.getByRole('navigation', { name: 'Rooms' }).getByText('Scratchpad').click();
    await expect(page.locator('main').getByText('Edited safe note #updated')).toHaveCount(0);
    await expect(page.locator('main').getByText('const vaultReady = true;')).toBeVisible();
  });

  test('searches across rooms including edited entries and jumps to matching room', async ({
    page,
  }) => {
    await enterLocalVault(page);

    await createRoom(page, 'Recipes');
    await sendMessage(page, 'Original pasta note');

    // Edit note to verify search index updates on edit
    const recipeBubble = page.locator('.vault-bubble-container', { hasText: 'Original pasta note' });
    await recipeBubble.hover();
    await recipeBubble.getByRole('button', { name: 'Edit entry' }).click();
    await page.locator('main .vault-bubble-container textarea').fill('Spicy ramen broth recipe #cooking');
    await page.locator('main .vault-bubble-container').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('main').getByText('Spicy ramen broth recipe #cooking')).toBeVisible();

    // Switch to another room so jump-to-entry must switch rooms
    await page.getByRole('navigation', { name: 'Rooms' }).getByText('Quick Notes').click();
    await expect(page.locator('header').getByText('Quick Notes')).toBeVisible();

    // Open search drawer and search for the edited entry
    await page.getByRole('button', { name: 'Search saved notes' }).click();
    const searchDrawer = page.locator('aside', { hasText: 'Search Vault' });
    const searchInput = searchDrawer.getByPlaceholder('Search text or #tags...');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('ramen');

    const hitButton = searchDrawer.getByRole('button', { name: /Spicy ramen broth recipe/i });
    await expect(hitButton).toBeVisible();
    await hitButton.click();

    // Confirm app jumped back to Recipes room and displays the entry
    await expect(page.locator('header').getByText('Recipes')).toBeVisible();
    await expect(page.locator('main').getByText('Spicy ramen broth recipe #cooking')).toBeVisible();
  });
});
