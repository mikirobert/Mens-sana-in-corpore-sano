# Mens sana in corpore sano

[![The hero of the site: Hercules sits in a bronze bowl and a bust of Athena balances him on a Roman steelyard](screenshot.jpg)](https://mikirobert.github.io/Mens-sana-in-corpore-sano/)

**[Step on the scale](https://mikirobert.github.io/Mens-sana-in-corpore-sano/)** in English or Romanian.

Roman steelyards often had a small bust as the counterweight. A head really did balance a body. This site turns that object into a BMI calculator you can drag.

- **The scale** gives your BMI, a healthy weight for your height and the energy you use in a day.
- **Food** compares how much of 17 foods it takes to reach 100 kcal.
- **Errata** lists what the 2021 version of this site got wrong next to the evidence.
- **Mind** plans your sleep and counts your movement for the week.

Type an impossible weight and see what happens.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

The formulas live in `calc.js` and the texts in `en.js` and `ro.js`. Run the tests with `node --test`.

## Sources

| What | Where it comes from |
| --- | --- |
| BMI and waist limits | [NICE NG246](https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity) and [WHO](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight) |
| Energy use | [Mifflin and St Jeor, 1990](https://pubmed.ncbi.nlm.nih.gov/2305711/) with [FAO activity levels](https://www.fao.org/4/y5686e/y5686e07.htm) |
| Food energy | [USDA FoodData Central](https://fdc.nal.usda.gov/) |
| Movement and sleep | [WHO](https://www.who.int/initiatives/behealthy/physical-activity) and [AASM/SRS, 2015](https://pubmed.ncbi.nlm.nih.gov/26039963/) |
| Photos of the art | [The Metropolitan Museum of Art Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access), CC0 |

The site gives general advice for adults and does not replace a doctor.

## Authors

[Miki Moraru](https://github.com/mikirobert) and [Rares Ababei](https://github.com/Rarusss) built the first version in May 2021. It is still here under the tag [`2021`](https://github.com/mikirobert/Mens-sana-in-corpore-sano/tree/2021).

## License

The code is under the [MIT license](LICENSE). The museum photos are in the public domain under CC0.
