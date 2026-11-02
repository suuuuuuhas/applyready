import {test,expect} from '@playwright/test'

test('direct feedback waits for consent, sends metadata only and retries the same report',async({page})=>{
  const reports:Record<string,unknown>[]=[]
  await page.route('**/api/feedback',async route=>{
    const data=route.request().postDataJSON(); reports.push(data)
    await route.fulfill({status:reports.length===1?503:201,contentType:'application/json',body:JSON.stringify(reports.length===1?{error:'Storage unavailable.'}:{saved:true,reference:data.requestId})})
  })
  await page.goto('/')
  await page.getByText('Rejected anyway? Report a rule problem.',{exact:true}).click()
  const send=page.getByRole('button',{name:'Send rule report',exact:true})
  await expect(send).toBeDisabled(); expect(reports).toHaveLength(0)
  await page.getByRole('checkbox',{name:/I reviewed this metadata/}).check()
  await send.click(); await expect(page.getByRole('alert')).toContainText('Storage unavailable')
  await send.click(); await expect(page.getByRole('status')).toContainText('Report saved')
  expect(reports).toHaveLength(2)
  expect(reports[0]).toEqual(reports[1])
  expect(Object.keys(reports[0]).sort()).toEqual(['consent','packId','packVersion','reason','requestId','targetId'])
})
