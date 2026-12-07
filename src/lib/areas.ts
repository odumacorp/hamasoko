/** Counties and estates offered in the drop-downs, with rough centre points. */
export const AREAS: Record<string, Record<string, [number, number]>> = {
  Nairobi: {
    Kilimani: [-1.2907, 36.7869], Westlands: [-1.2676, 36.8108], Kileleshwa: [-1.2802, 36.7819],
    Lavington: [-1.2786, 36.7672], Kasarani: [-1.2219, 36.8973], "South B": [-1.3103, 36.8374],
    "South C": [-1.3207, 36.8283], Embakasi: [-1.3231, 36.8947], Roysambu: [-1.2183, 36.8869],
    Langata: [-1.3621, 36.7451], Parklands: [-1.2634, 36.8175], Donholm: [-1.2966, 36.8881],
  },
  Kiambu: {
    Ruaka: [-1.2061, 36.7808], Juja: [-1.1018, 37.0144], Thika: [-1.0333, 37.0693],
    Kikuyu: [-1.2467, 36.6628], Ruiru: [-1.1450, 36.9608],
  },
  Kajiado: { Rongai: [-1.3939, 36.7442], Kitengela: [-1.4752, 36.9611], Ngong: [-1.3527, 36.6699] },
  Mombasa: { Nyali: [-4.0225, 39.7136], Bamburi: [-3.9928, 39.7236], Tudor: [-4.0385, 39.6636] },
  Kisumu: { Milimani: [-0.1086, 34.7503], Nyalenda: [-0.1150, 34.7650], Mamboleo: [-0.0617, 34.7747] },
  Nakuru: { "Nakuru town": [-0.3031, 36.0800], Milimani: [-0.2833, 36.0667], Lanet: [-0.2900, 36.1400] },
};

export function areaCentre(county: string, area: string): { lat: number; lng: number } | null {
  const p = AREAS[county]?.[area];
  return p ? { lat: p[0], lng: p[1] } : null;
}
