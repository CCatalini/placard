/**
 * ImageNet classes that count as a garment. Some are fabrics or objects that
 * the model confuses with clothes laid flat, such as a quilt or a sleeping bag.
 */
const GARMENT_CLASSES: readonly number[] = [
  399, // abaya
  400, // academic gown
  411, // apron
  414, // backpack
  419, // Band Aid
  433, // bathing cap
  434, // bath towel
  439, // bearskin
  443, // bib
  445, // bikini
  446, // binder
  451, // bolo tie
  452, // bonnet
  457, // bow tie
  459, // brassiere
  461, // breastplate
  464, // buckle
  465, // bulletproof vest
  474, // cardigan
  488, // chain
  490, // chain mail
  496, // Christmas stocking
  501, // cloak
  502, // clog
  514, // cowboy boot
  515, // cowboy hat
  518, // crash helmet
  524, // cuirass
  529, // diaper
  531, // digital watch
  533, // dishrag
  539, // doormat
  549, // envelope
  552, // feather boa
  560, // football helmet
  568, // fur coat
  570, // gasmask
  578, // gown
  584, // hair slide
  591, // handkerchief
  597, // holster
  600, // hook
  601, // hoopskirt
  608, // jean
  610, // jersey
  614, // kimono
  615, // knee pad
  616, // knot
  617, // lab coat
  619, // lampshade
  630, // Loafer
  636, // mailbag
  638, // maillot
  639, // maillot
  643, // mask
  652, // military uniform
  655, // miniskirt
  658, // mitten
  667, // mortarboard
  669, // mosquito net
  679, // necklace
  689, // overskirt
  692, // packet
  697, // pajama
  700, // paper towel
  715, // pickelhaube
  721, // pillow
  728, // plastic bag
  735, // poncho
  741, // prayer rug
  747, // punching bag
  748, // purse
  750, // quilt
  770, // running shoe
  772, // safety pin
  774, // sandal
  775, // sarong
  793, // shower cap
  794, // shower curtain
  796, // ski mask
  797, // sleeping bag
  806, // sock
  808, // sombrero
  824, // stole
  826, // stopwatch
  834, // suit
  836, // sunglass
  837, // sunglasses
  840, // swab
  841, // sweatshirt
  842, // swimming trunks
  869, // trench coat
  879, // umbrella
  885, // velvet
  887, // vestment
  893, // wallet
  894, // wardrobe
  903, // wig
  906, // Windsor tie
  911, // wool
];

// Tuned with public photos: https://github.com/alexeygrigorev/clothing-dataset-small
// for clothes, Imagewoof for dogs, Imagenette and COCO for everything else.
const MIN_GARMENT_SCORE = 0.2;

/** Expects the probability of each of the 1000 ImageNet classes. */
export function isGarment(probabilities: ArrayLike<number>): boolean {
  const score = GARMENT_CLASSES.reduce((sum, index) => sum + (probabilities[index] ?? 0), 0);
  return score >= MIN_GARMENT_SCORE;
}
