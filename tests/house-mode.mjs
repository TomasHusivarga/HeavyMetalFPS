import assert from 'node:assert/strict'

export async function selectHouseLights(page) {
  async function ready(title, action) {
    await page.locator('#play:enabled').waitFor({ timeout: 120000 })
    assert.equal(await page.locator('h1').textContent(), title)
    assert.equal(
      await page.locator('#play').textContent(),
      action,
      await page.locator('#story').textContent(),
    )
  }
  await ready('Survival', 'Start run')
  await page.getByRole('button', { name: 'House Lights', exact: true }).click()
  await ready('House Lights', 'Enter the pit')
  assert.ok(await page.locator('#loadout').isHidden())
  assert.ok(await page.getByRole('button', { name: 'Survival', exact: true }).isEnabled())
}
