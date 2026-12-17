import { createSelector } from 'reselect';
import * as R from 'ramda';

const EMPTY_ARRAY = [];
const DEFAULT_DEPARTURE_GEO_ID = 0;

const domain = (_) => _.geo;
const departureGeoID = (_, { geoID }) => geoID;
const getDepartureID = (_, { departureID }) => departureID;
const getIATA = (_, { iata }) => iata;
const getCountryID = (_, { countryID }) => countryID;
const getHotelID = (_, { hotelID }) => hotelID;
const getHotelKey = (_, { hotelKey }) => hotelKey;
const getTransport = (_, { transport }) => transport;

const getDeparturesByImmutableStructure = createSelector(
    domain,
    (geo) => geo.get('departures')
);

export const getDepartures = () => createSelector(
    getDeparturesByImmutableStructure,
    departureGeoID,
    (map, geoID) => R.propOr(EMPTY_ARRAY, geoID, map.toJS())
);

export const getDepartureByDefaultGeo = () => createSelector(
    getDeparturesByImmutableStructure,
    getDepartureID,
    (map, id) => R.find(
        (departure) => departure.id === id,
        R.propOr(EMPTY_ARRAY, DEFAULT_DEPARTURE_GEO_ID, map.toJS())
    )
);

export const getDepartureById = () => createSelector(
    getDepartures(),
    getDepartureID,
    (list, id) => R.find(
        R.pipe(R.prop('id'), R.equals(id)),
        list
    )
);

export const getDepartureByIATA = () => createSelector(
    getDepartures(),
    getIATA,
    (list, code) => R.find(
        R.pipe(R.prop('iata'), R.equals(code)),
        list
    )
);

export const getDeparturesByCountries = () => createSelector(
    getDepartures(),
    getTransport,
    (departures, transport) => R.call(
        R.pipe(
            R.filter(({ transports }) => transports.includes(transport)),
            R.collectBy(R.path(['country', 'id'])),
            R.map(R.sortWith([
                R.descend(R.propOr(-Infinity, 'weight')),
                ({ name: a }, { name: b }) => a.localeCompare(b)
            ])),
            R.map((countryDepartures) => ({ ...R.head(countryDepartures).country, departures: countryDepartures })),
            R.sort(R.descend(R.pathOr(-Infinity, ['departures', 0, 'weight']))),
            R.partition(R.pathSatisfies(R.isNotNil, ['departures', 0, 'weight'])),
            R.zipObj(['popular', 'rest'])
        ),
        departures
    )
);

export const getFlightPorts = createSelector(
    domain,
    (geo) => geo.get('flightPorts')
);

export const getFlightPort = () => createSelector(
    getFlightPorts,
    getIATA,
    (ports, iata) => R.prop(iata, ports)
);

export const getOperators = () => createSelector(
    domain,
    (_, { key }) => key,
    (geo, key) => R.call(
        R.pipe(
            (operators) => operators.toObject(),
            R.prop(key),
            R.ifElse(
                Boolean,
                (operators) => operators.toArray(),
                R.always(EMPTY_ARRAY)
            )
        ),
        geo.get('operators')
    )
);

export const getOperatorsMap = () => createSelector(
    getOperators(),
    (operators) => R.call(
        R.pipe(
            R.map((operator) => [operator.id, operator]),
            R.fromPairs
        ),
        operators
    )
);

export const getOperator = () => createSelector(
    getOperators(),
    (_, { operatorID }) => operatorID,
    (operatorsArray, findID) => R.find(
        ({ id }) => Number(id) === Number(findID),
        operatorsArray
    )
);

export const getActiveOperators = () => createSelector(
    getOperators(),
    R.filter(R.prop('active'))
);

export const getOperatorsSortedByRank = () => createSelector(
    getOperators(),
    R.sortWith([
        R.ascend(R.propOr(Infinity, 'rank')),
        ({ name: a }, { name: b }) => a.localeCompare(b)
    ])
);

const getCountriesByImmutableStructure = createSelector(
    domain,
    (geo) => geo.get('countries')
);

export const getCountries = createSelector(
    getCountriesByImmutableStructure,
    (countries) => countries.toArray()
);

export const getTopCountries = createSelector(
    getCountries,
    (countries) => countries.filter((country) => country.weight > 0)
);

export const getCountry = () => createSelector(
    getCountries,
    getCountryID,
    (countries, id) => R.find(
        (country) => country.id === id,
        countries
    )
);

export const getTopCountry = createSelector(
    getCountries,
    R.pipe(
        R.sort(R.descend(R.prop('weight'))),
        R.head
    )
);

export const getCitiesStore = createSelector(
    domain,
    (geo) => geo.get('cities').toObject()
);

export const getCitiesByCountry = createSelector(
    getCitiesStore,
    getCountryID,
    (citiesStore, countryID) => R.prop(countryID, citiesStore)?.toArray() ?? EMPTY_ARRAY
);

const getHotelsStore = createSelector(
    domain,
    (geo) => geo.get('hotels')
);

const getHotelsImmutableStructureByCountry = () => createSelector(
    getHotelsStore,
    getCountryID,
    (store, countryID) => R.prop(countryID, store.toObject())
);

export const getHotelsByCountry = () => createSelector(
    getHotelsImmutableStructureByCountry(),
    (hotels) => hotels ? hotels.toArray() : EMPTY_ARRAY
);

export const getHotelByCountry = () => createSelector(
    getHotelsByCountry(),
    getHotelID,
    (hotels, id) => R.find(
        (hotel) => hotel.id === id,
        hotels
    )
);

export const getHotelsByKey = () => createSelector(
    getHotelsStore,
    getHotelKey,
    (hotelsStore, key) => hotelsStore.has(key)
        ? hotelsStore.get(key).toArray()
        : EMPTY_ARRAY
);

export const getHotelByKey = () => createSelector(
    getHotelsByKey,
    getHotelID,
    (hotels, id) => R.find((hotel) => hotel.id === id, hotels)
);

const getGeoTree = (state) => domain(state).get('geoTree');

export const getGeoTreeByCountryId = (state, { countryID }) => getGeoTree(state)[countryID] || EMPTY_ARRAY;

const getSuggestEntities = createSelector(
    domain,
    (geo) => geo.get('suggestEntities')
);

const getSuggestionIndex = (state, { key }) => domain(state).getIn(['suggestions', key]);

export const getSuggests = () => createSelector(
    getSuggestEntities,
    getSuggestionIndex,
    (entities, index) => {
        if (!index) {
            return index;
        }

        const hydrate = (type) => (index[type] || EMPTY_ARRAY)
            .map((id) => entities[type][id])
            .filter(Boolean);

        return {
            country: hydrate('country'),
            city:    hydrate('city'),
            hotel:   hydrate('hotel'),
        };
    }
);

export const getSuggestEntity = (state, { type, id }) => getSuggestEntities(state)[type]?.[id];
