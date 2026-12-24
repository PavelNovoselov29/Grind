// =============================================================
//  Upozornění na konec pauzy, když je telefon zamčený.
//
//  Při zamčeném displeji iOS uspí JavaScript, takže vibrace z RestTimeru
//  nepřijde. Upozornění proto dostane systém dopředu s časem konce a sám ho
//  ukáže. V otevřené appce se nezobrazuje (presentationOptions: [] v
//  capacitor.config.json) — tam konec pauzy ukazuje a zavibruje lišta.
// =============================================================
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const ID = 4201 // jedna pauza = jedno upozornění, nové nahradí staré

// Vyrobí funkci sync(endAt | null). Volání jdou po jednom za sebou a platí
// jen poslední: rychlé +15/+15/konec tak nikdy nenechá viset staré upozornění.
export function createRestNotifier(plugin, isNative) {
  let latest = 0
  let queue = Promise.resolve()
  return function sync(endAt) {
    if (!isNative()) return queue
    const mine = ++latest
    queue = queue.then(async () => {
      if (mine !== latest) return
      try {
        await plugin.cancel({ notifications: [{ id: ID }] })
        if (!endAt) return
        // Systém se zeptá jen jednou, při první pauze. Kdo odmítne, má dál lištu.
        let { display } = await plugin.checkPermissions()
        if (display.startsWith('prompt')) display = (await plugin.requestPermissions()).display
        if (display !== 'granted' || mine !== latest || endAt <= Date.now()) return
        await plugin.schedule({
          notifications: [
            {
              id: ID,
              title: 'Rest is over',
              body: 'Time for your next set.',
              schedule: { at: new Date(endAt), allowWhileIdle: true },
            },
          ],
        })
      } catch {
        /* upozornění je pohodlí, trénink na něm nesmí spadnout */
      }
    })
    return queue
  }
}

export const syncRestNotification = createRestNotifier(LocalNotifications, () => Capacitor.isNativePlatform())
