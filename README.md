# ZEBRA Tools

Editor support for **ZEBRA**, the steady-state LWR thermal analysis code used in nuclear engineering courses. Run ZEBRA from VS Code, see what every number in `zebra.in` means, and plot `ZEBRA.OUT`. No Python required.

**ZEBRA itself is not included.** You need your own `ZEBRA.exe` with `Zebra_Prop_Liq.txt` and `Zebra_Prop_Sat.txt` in the same folder. Running ZEBRA works on Windows; hover help and plots work everywhere.

**[English](#english) | [Türkçe](#türkçe)**

## English

1. Open `zebra.in`. `.in` files with `zebra` in the name are recognized; otherwise choose the **ZEBRA** language at the bottom right. ZEBRA outputs (`.OUT`) are recognized by name or by their first line.
2. Hover over a number to see its card, meaning, unit, SI value and options. Pick option codes from a list with **Ctrl+Space**.
3. Run with **Ctrl+Alt+R**, open plots with **Ctrl+Alt+P**, or use the buttons at the top right.

- Wrong or inconsistent values are underlined as you type (**Problems** panel); lines ZEBRA does not read are faded. Add a forgotten extra card with **Ctrl+.**.
- **Find power limit** (context menu): raises the power fraction until CHFR or fuel center temperature reaches your limit. Result files are not touched.
- Turn off the labels before the numbers with `zebra.inlayHints`.
- For a new input, type `pwr` or `bwr` in an empty file and press **Tab**.
- `ZEBRA.exe` is searched in the input's folder and its parents. If not found you are asked, and it is saved in `zebra.exePath`.
- Results are written next to the input under the input's name. The previous result is kept as `_onceki`. A failed run never overwrites a good result; it is written as `_hatali.OUT`.
- Pressure drop is read from the `.DP` file with the same name as the `.OUT`; if it is missing or from another run, it is not listed.
- To compare, select several `.OUT` files in the Explorer and right-click, or press **Compare** in the panel. **Difference (Δ)** plots the change from the first run. Open panels refresh after a new run. **Compare with previous (Δ)** shows the change between the last two runs in one click.
- Enter a **Limit** to see the heights where it is exceeded, or the remaining margin. **Boiling regions** shades the plot by region.
- Plots are dark in a dark theme (`zebra.plotTheme`); saved files always have a white background.
- **Ctrl+Shift+O** jumps to `zebra.in` cards and `ZEBRA.OUT` sections.
- The language follows VS Code; change it with the `zebra.language` setting or the box in the plot panel.

## Türkçe

1. `zebra.in` dosyasını açın. Adında `zebra` geçen `.in` dosyaları tanınır; başka adlarda sağ alttan dili **ZEBRA** seçin. ZEBRA çıktıları (`.OUT`) adından ya da ilk satırından tanınır.
2. Bir sayının üzerine gelin: kartı, anlamı, birimi, SI karşılığı ve seçenekleri görünür. Seçenek kodları **Ctrl+Boşluk** ile listeden seçilir.
3. **Ctrl+Alt+R** ile çalıştırın, **Ctrl+Alt+P** ile grafikleri açın. Düğmeler sağ üsttedir.

- Hatalı ya da tutarsız değerlerin altı yazarken çizilir (**Sorunlar** paneli); ZEBRA'nın okumadığı satırlar soluklaşır. Unutulan ek kart **Ctrl+.** ile eklenir.
- **Güç sınırını bul** (sağ tık menüsü): CHFR ya da yakıt merkez sıcaklığı verdiğin sınıra gelene kadar güç oranını artırır. Sonuç dosyalarına dokunmaz.
- Sayıların önündeki etiketler `zebra.inlayHints` ayarıyla kapatılır.
- Yeni girdi için boş dosyada `pwr` ya da `bwr` yazıp **Tab**'a basın.
- `ZEBRA.exe` girdinin klasöründe ve üst klasörlerinde aranır. Bulunamazsa sorulur ve `zebra.exePath` ayarına yazılır.
- Sonuçlar girdinin yanına, girdinin adıyla yazılır (`.OUT`, `.D`, `.DP`, `.SAS`). Bir önceki sonuç `_onceki` adıyla kalır. Başarısız koşu iyi sonucu ezmez; `_hatali.OUT` olarak yazılır.
- Basınç düşüşü `.OUT` ile aynı addaki `.DP` dosyasından okunur; dosya yoksa ya da başka koşudansa listede çıkmaz.
- Karşılaştırmak için Gezgin'de birkaç `.OUT` dosyası seçip sağ tıklayın ya da panelde **Karşılaştır** deyin. **Fark (Δ)** ilk koşudan farkı çizer. Koşu yenilenince açık panel de yenilenir. **Öncekiyle karşılaştır (Δ)** son iki koşunun farkını tek tıkla açar.
- **Limit** yazınca sınırın aşıldığı yükseklikler ya da kalan pay görünür. **Kaynama bölgeleri** grafiği bölgelere göre boyar.
- Koyu temada grafik de koyudur (`zebra.plotTheme`); kaydedilen dosyalar beyaz zeminlidir.
- **Ctrl+Shift+O**, `zebra.in` kartlarına ve `ZEBRA.OUT` bölümlerine atlar.
- Dil VS Code'un dilini izler; `zebra.language` ayarından ya da grafik panelindeki kutudan değiştirilir.

ZEBRA programı eklentiye dahil değildir; `ZEBRA.exe` ve iki `Zebra_Prop` tablosu sizde olmalıdır.

---

This is an independent tool. It is not affiliated with Penn State University, the authors of ZEBRA, or Zebra Technologies. Results must be checked independently before use in design, licensing or safety decisions.
