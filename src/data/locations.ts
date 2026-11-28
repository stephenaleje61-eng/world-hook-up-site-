export interface CountryLocationData {
  country: string;
  regions: Record<string, string[]>;
}

export const WORLD_LOCATIONS: CountryLocationData[] = [
  {
    country: 'United States',
    regions: {
      California: ['Los Angeles', 'San Francisco', 'San Diego', 'Sacramento'],
      'New York': ['New York City', 'Buffalo', 'Rochester', 'Albany'],
      Florida: ['Miami', 'Orlando', 'Tampa', 'Jacksonville'],
      Texas: ['Austin', 'Houston', 'Dallas', 'San Antonio'],
      Nevada: ['Las Vegas', 'Reno'],
      Illinois: ['Chicago', 'Aurora'],
    },
  },
  {
    country: 'United Kingdom',
    regions: {
      England: ['London', 'Manchester', 'Birmingham', 'Liverpool', 'Bristol', 'Leeds'],
      Scotland: ['Edinburgh', 'Glasgow', 'Aberdeen'],
      Wales: ['Cardiff', 'Swansea'],
      'Northern Ireland': ['Belfast', 'Derry'],
    },
  },
  {
    country: 'Canada',
    regions: {
      Ontario: ['Toronto', 'Ottawa', 'Mississauga', 'Hamilton'],
      'British Columbia': ['Vancouver', 'Victoria', 'Kelowna'],
      Quebec: ['Montreal', 'Quebec City', 'Laval'],
      Alberta: ['Calgary', 'Edmonton'],
    },
  },
  {
    country: 'Australia',
    regions: {
      'New South Wales': ['Sydney', 'Newcastle', 'Wollongong'],
      Victoria: ['Melbourne', 'Geelong'],
      Queensland: ['Brisbane', 'Gold Coast', 'Cairns'],
      'Western Australia': ['Perth', 'Fremantle'],
    },
  },
  {
    country: 'Germany',
    regions: {
      Berlin: ['Berlin'],
      Bavaria: ['Munich', 'Nuremberg', 'Augsburg'],
      Hamburg: ['Hamburg'],
      'North Rhine-Westphalia': ['Cologne', 'Dusseldorf', 'Dortmund'],
      Hesse: ['Frankfurt', 'Wiesbaden'],
    },
  },
  {
    country: 'France',
    regions: {
      'Ile-de-France': ['Paris', 'Versailles'],
      "Provence-Alpes-Cote d'Azur": ['Nice', 'Marseille', 'Cannes'],
      'Auvergne-Rhone-Alpes': ['Lyon', 'Grenoble'],
      Occitanie: ['Toulouse', 'Montpellier'],
    },
  },
  {
    country: 'Spain',
    regions: {
      Madrid: ['Madrid'],
      Catalonia: ['Barcelona', 'Girona'],
      Andalusia: ['Seville', 'Malaga', 'Marbella'],
      Valencia: ['Valencia', 'Alicante'],
    },
  },
  {
    country: 'Italy',
    regions: {
      Lazio: ['Rome'],
      Lombardy: ['Milan', 'Bergamo'],
      Tuscany: ['Florence', 'Pisa'],
      Campania: ['Naples'],
    },
  },
  {
    country: 'Netherlands',
    regions: {
      'North Holland': ['Amsterdam', 'Haarlem'],
      'South Holland': ['Rotterdam', 'The Hague'],
      Utrecht: ['Utrecht'],
    },
  },
  {
    country: 'Brazil',
    regions: {
      'Sao Paulo': ['Sao Paulo', 'Campinas'],
      'Rio de Janeiro': ['Rio de Janeiro', 'Niteroi'],
      Bahia: ['Salvador'],
      'Minas Gerais': ['Belo Horizonte'],
    },
  },
  {
    country: 'Nigeria',
    regions: {
      Lagos: ['Lagos', 'Ikeja', 'Lekki', 'Victoria Island'],
      Abuja: ['Abuja', 'Garki', 'Wuse'],
      Rivers: ['Port Harcourt'],
      Oyo: ['Ibadan'],
    },
  },
  {
    country: 'South Africa',
    regions: {
      Gauteng: ['Johannesburg', 'Pretoria', 'Sandton'],
      'Western Cape': ['Cape Town', 'Stellenbosch'],
      'KwaZulu-Natal': ['Durban'],
    },
  },
  {
    country: 'Ghana',
    regions: {
      'Greater Accra': ['Accra', 'Tema'],
      Ashanti: ['Kumasi'],
    },
  },
  {
    country: 'Kenya',
    regions: {
      Nairobi: ['Nairobi'],
      Mombasa: ['Mombasa'],
    },
  },
  {
    country: 'United Arab Emirates',
    regions: {
      Dubai: ['Dubai'],
      'Abu Dhabi': ['Abu Dhabi'],
    },
  },
  {
    country: 'Japan',
    regions: {
      Tokyo: ['Tokyo', 'Shibuya', 'Shinjuku'],
      Osaka: ['Osaka'],
      Kyoto: ['Kyoto'],
    },
  },
  {
    country: 'Thailand',
    regions: {
      Bangkok: ['Bangkok'],
      Phuket: ['Phuket'],
      'Chiang Mai': ['Chiang Mai'],
    },
  },
  {
    country: 'Philippines',
    regions: {
      'Metro Manila': ['Manila', 'Makati', 'Quezon City'],
      Cebu: ['Cebu City'],
    },
  },
  {
    country: 'Mexico',
    regions: {
      'Mexico City': ['Mexico City'],
      Jalisco: ['Guadalajara', 'Puerto Vallarta'],
      'Quintana Roo': ['Cancun', 'Playa del Carmen'],
    },
  },
  {
    country: 'Colombia',
    regions: {
      Bogota: ['Bogota'],
      Antioquia: ['Medellin'],
      Bolivar: ['Cartagena'],
    },
  },
];

export const ALL_COUNTRIES = WORLD_LOCATIONS.map((c) => c.country).sort();

export function getRegionsForCountry(country: string): string[] {
  const entry = WORLD_LOCATIONS.find((c) => c.country === country);
  return entry ? Object.keys(entry.regions).sort() : [];
}

export function getCitiesForRegion(country: string, region: string): string[] {
  const entry = WORLD_LOCATIONS.find((c) => c.country === country);
  if (!entry) return [];
  return entry.regions[region] ? [...entry.regions[region]].sort() : [];
}
