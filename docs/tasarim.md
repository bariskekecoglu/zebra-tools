# ZEBRA Tools: tasarım ve plan (2026-12-23, kullanıcı onayladı)

**Amaç:** ZEBRA'yı VS Code içinden çalıştırmak, `zebra.in` sayılarını hover ile açıklamak, `ZEBRA.OUT` sonuçlarını çizmek. Türkçe ve İngilizce.

**Seçilen yol:** tek eklenti, düz JavaScript, Python yok. Ayrı grafik eklentisi (iki kurulum) ve Python araçları (gereksiz bağımlılık) elendi. Çizim kodu FRAPCON Plotter'dan gelir.

**Kapsam dışı:** zaman animasyonu, 3B, GIF.

| Dosya | Görev |
|---|---|
| `cards.js` | Girdi değerini karta eşler, hover metnini üretir. `locate`, `explain`, `diagnose`, `fixes`, `hints` |
| `editor.js` | Hover, canlı uyarılar, sayı etiketleri, eksik kart ekleme, seçenek listesi, Outline |
| `power.js` | Güç sınırı arama. `findPower(text, id, limit, run, report)` |
| `run.js` | Geçici klasörde koşu, sonuç kopyalama. `runZebra(exe, source, onStart)`, `keepResults(work, input, ok)` |
| `media/core.js` | `ZEBRA.OUT` okuma, birim, özet, CSV |
| `media/scene.js`, `export.js`, `plot.js` | Çizim, kayıt, panel |
| `extension.js` | VS Code komutları |
| `test.js` | Hepsinin testi; `../zebra/ZEBRA.exe` varsa gerçek ZEBRA ile |

## Girdi kaynağı

"Chapter 8 Nuc E 430.pdf" bölüm 8.2 (sayfa 8-25 - 8-37) ve "Lecture 14.ppt" (geçerlilik aralıkları). Aşağıdakiler ayrıca ZEBRA.exe ile denendi.

- Kart sırası: 1-8, sonra 9 (akı şekli 5-8), Rohsenow, boşluk, W-3, ızgara kartları. ZEBRA çıktısı Rohsenow, boşluk ve W-3 kartlarına 9, 10, 11 der; eklenti kılavuzun adlarını kullanır.
- Kart yeni satırda başlar, eksik değer sonraki satırdan tamamlanır, fazlası okunmaz. Tam sayı ya da ondalık yazmak fark etmez.
- Eksi akı şekli aynı sonucu verir, yalnız güç dağılımı tablolarını yazdırır.
- PC/EC soğutucuyu, PW/EW zarf yüzeyi ısı akısını, PQ/EQ yakıttaki ısı üretimini çarpar.
- Programda olup kılavuzda olmayanlar: taşınım 4 ve kaynama 4 katsayıyı 0 yapar; CHF 6 ve 7 sıfır verir; akı şekli 9.
- Seçeneklere 0 yazmak ve 30 yakıt bölmesi programı çökertir (20 çalışır).
- W-3 denkleminde 1 dışındaki her değer 2 gibi davranır.
- Bölüm 8.1 denklemleri ZEBRA çıktısıyla tutuyor: taşınım (8-47), Jens-Lottes (8-44), boşluk (8-26), kalite (8-41).
- Kart 9 oranı 5-8 şekillerinde yalnız genliği ölçekler, güç korunmaz: Westinghouse 1.2 -> 0.81, 1.4 -> 0.94, 1.48 -> 1.00, 1.6 -> 1.08. Şekil 1-3'te güç korunur.
- Kart 5'teki boşluk değeri kullanılmaz (0 ile 0.02 aynı sonucu verir); ZEBRA boşluğu çaplardan hesaplar.
- Kart dolmadan yazılan `! yorum` ZEBRA'yı durdurur (hata 59); hover'ın uyarısı doğrudur.
- Atlanan değer (`2*`, `,,`) ZEBRA'da 0 kalır; hover da 0 gösterir.
- Doğrulanamayan: akı şekli 4 ve 9'un ek satırları.
