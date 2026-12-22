import { useRef, useState, useEffect, useMemo } from 'react';
import { geoPath, geoNaturalEarth1 } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection } from 'geojson';
import worldAtlasTopology from 'world-atlas/countries-110m.json';
import type { Region } from '@/types';

interface WorldMapProps {
  selectedRegion: Region;
  onSelectRegion: (region: Region) => void;
  regionCounts?: Record<string, number>;
}

// ISO 3166-1 numeric codes grouped by continent
const europeCodes = new Set([
  '008', '020', '040', '056', '070', '100', '112', '191', '203', '208',
  '233', '234', '246', '250', '276', '292', '300', '336', '348', '352',
  '372', '380', '428', '438', '440', '442', '470', '492', '498', '499',
  '528', '578', '616', '620', '642', '643', '674', '688', '703', '705',
  '724', '744', '752', '756', '804', '807', '826', '831', '832', '833',
]);
const asiaCodes = new Set([
  '004', '031', '048', '050', '051', '064', '096', '104', '116', '144',
  '156', '158', '196', '275', '344', '356', '360', '364', '368', '376',
  '392', '398', '400', '408', '410', '414', '417', '418', '422', '458',
  '462', '496', '512', '524', '586', '608', '626', '634', '682', '704',
  '760', '762', '764', '784', '792', '795', '860', '887',
]);
const africaCodes = new Set([
  '012', '024', '072', '108', '120', '132', '140', '148', '174', '178',
  '180', '204', '226', '231', '232', '262', '266', '270', '288', '324',
  '384', '404', '426', '430', '434', '450', '454', '466', '478', '480',
  '504', '508', '516', '562', '566', '624', '646', '678', '686', '690',
  '694', '706', '710', '716', '728', '729', '732', '768', '788', '800',
  '818', '834', '854', '894',
]);
const northAmericaCodes = new Set([
  '044', '052', '060', '084', '124', '136', '188', '192', '212', '214',
  '222', '304', '312', '320', '340', '388', '474', '484', '500', '531',
  '533', '534', '558', '591', '630', '652', '659', '660', '662', '663',
  '666', '670', '780', '796', '840',
]);
const southAmericaCodes = new Set([
  '032', '068', '076', '152', '170', '218', '238', '254', '328', '600',
  '604', '740', '858', '862',
]);
const oceaniaCodes = new Set([
  '016', '036', '184', '242', '258', '296', '316', '520', '540', '548',
  '554', '570', '574', '580', '583', '584', '585', '598', '612', '772',
  '776', '798', '876', '882',
]);
const antarcticaCodes = new Set(['010']);

const continentMap: Record<string, Region> = {};
europeCodes.forEach((c) => { continentMap[c] = 'Avrupa'; });
asiaCodes.forEach((c) => { continentMap[c] = 'Asya'; });
africaCodes.forEach((c) => { continentMap[c] = 'Afrika'; });
northAmericaCodes.forEach((c) => { continentMap[c] = 'Kuzey Amerika'; });
southAmericaCodes.forEach((c) => { continentMap[c] = 'Güney Amerika'; });
oceaniaCodes.forEach((c) => { continentMap[c] = 'Okyanusya'; });
antarcticaCodes.forEach((c) => { continentMap[c] = 'Antarktika'; });

const worldTopology = worldAtlasTopology as unknown as Topology<{
  countries: GeometryCollection;
}>;
const geoData: FeatureCollection = feature(
  worldTopology,
  worldTopology.objects.countries
) as unknown as FeatureCollection;

interface CountryPath {
  key: string;
  id: string;
  name: string;
  region: Region | null;
  d: string;
}

export default function WorldMap({
  selectedRegion,
  onSelectRegion,
  regionCounts,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 1000, height: 550 });

  useEffect(() => {
    const update = () => {
      if (containerRef.current) {
        const w = containerRef.current.clientWidth;
        setDimensions({ width: w, height: Math.max(450, w * 0.5) });
      }
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const paths: CountryPath[] = useMemo(() => {
    const projection = geoNaturalEarth1()
      .scale(dimensions.width / 6.2)
      .translate([dimensions.width / 2, dimensions.height / 2]);
    const pathGen = geoPath(projection);

    return geoData.features
      .map((f, index) => {
        const props = f.properties as Record<string, string> | null;
        const numericCode = String(f.id ?? '').padStart(3, '0');
        const region = continentMap[numericCode] ?? null;
        const d = pathGen(f) || '';
        return {
          key: `${numericCode}-${index}`,
          id: numericCode,
          name: props?.name ?? 'Unknown',
          region,
          d,
        };
      })
      .filter((p) => p.d);
  }, [dimensions.width, dimensions.height]);

  const getFill = (region: Region | null): string => {
    if (!region) return '#111820';
    if (selectedRegion === region) return '#f0b429';
    if (hoveredRegion === region) return '#2e4264';
    return '#1c2738';
  };

  const getStroke = (region: Region | null): string => {
    if (!region) return '#0a0e14';
    if (selectedRegion === region) return '#fcd34d';
    if (hoveredRegion === region) return '#5b7a9e';
    return '#0d1420';
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <svg
        width={dimensions.width}
        height={dimensions.height}
        className="w-full h-auto block"
        style={{ maxHeight: '72vh' }}
        role="img"
        aria-label="İnteraktif Dünya Kıtalar Haritası"
      >
        <defs>
          <radialGradient id="oceanGlow" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#0d1828" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#080d16" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#05080d" stopOpacity="0" />
          </radialGradient>
          <filter id="mapGlow" x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id="dotPattern" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="0.7" fill="#1a2538" />
          </pattern>
        </defs>

        <rect width={dimensions.width} height={dimensions.height} fill="url(#oceanGlow)" />
        <rect width={dimensions.width} height={dimensions.height} fill="url(#dotPattern)" opacity="0.3" />

        {paths.map((p) => (
          <path
            key={p.key}
            d={p.d}
            fill={getFill(p.region)}
            stroke={getStroke(p.region)}
            strokeWidth={selectedRegion === p.region ? 0.8 : 0.35}
            filter={selectedRegion === p.region ? 'url(#mapGlow)' : undefined}
            style={{
              transition: 'fill 0.3s ease, stroke 0.3s ease',
              cursor: p.region ? 'pointer' : 'default',
            }}
            onMouseEnter={() => p.region && setHoveredRegion(p.region)}
            onMouseLeave={() => setHoveredRegion(null)}
            onClick={() => {
              if (p.region) {
                onSelectRegion(selectedRegion === p.region ? 'Tümü' : p.region);
              }
            }}
          />
        ))}
      </svg>

      {hoveredRegion && hoveredRegion !== selectedRegion && (
        <div className="absolute pointer-events-none top-6 right-6 px-4 py-2.5 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-700/60 shadow-2xl">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-100">{hoveredRegion}</span>
            {regionCounts && typeof regionCounts[hoveredRegion] === 'number' && (
              <span className="px-1.5 py-0.5 text-[11px] font-medium rounded-full bg-amber-500/20 text-amber-300">
                {regionCounts[hoveredRegion]} belgesel
              </span>
            )}
          </div>
          <span className="block text-xs text-slate-400 mt-0.5">Tıklayarak kıtayı filtrele</span>
        </div>
      )}
    </div>
  );
}
