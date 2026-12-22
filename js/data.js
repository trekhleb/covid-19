const covidSchema = {
  headerRow: 0,
  stateColumn: 0,
  countryColumn: 1,
  latColumn: 2,
  lonColumn: 3,
  dateStartColumn: 4,
};

const covidDataLocalBaseURL = './data';
const covidDataRemoteBaseURL = 'https://raw.githubusercontent.com/CSSEGISandData/COVID-19/master/csse_covid_19_data/csse_covid_19_time_series';
const covidRecoveredEndDate = '8/4/21';

const confirmedPalette = ['#FF9F40', '#703600', '#D66700', '#FF800A', '#A34E00'];
const recoveredPalette = ['#4BC0C0', '#1D5353', '#379E9E', '#4BC0C0', '#2A7878'];
const deathsPalette = ['#FF6384', '#93001D', '#F90031', '#FF2D57', '#C60027'];

const covidDataTypes = {
  confirmed: {
    key: 'confirmed',
    title: 'Confirmed',
    dataSourceUrl: `${covidDataLocalBaseURL}/time_series_covid19_confirmed_global.csv`,
    fallbackDataSourceUrl: `${covidDataRemoteBaseURL}/time_series_covid19_confirmed_global.csv`,
    borderColor: confirmedPalette,
    alertClass: 'alert-warning',
    badgeClass: 'badge-warning',
  },
  recovered: {
    key: 'recovered',
    title: 'Recovered',
    dataSourceUrl: `${covidDataLocalBaseURL}/time_series_covid19_recovered_global.csv`,
    fallbackDataSourceUrl: `${covidDataRemoteBaseURL}/time_series_covid19_recovered_global.csv`,
    borderColor: recoveredPalette,
    alertClass: 'alert-success',
    badgeClass: 'badge-success',
  },
  deaths: {
    key: 'deaths',
    title: 'Deaths',
    dataSourceUrl: `${covidDataLocalBaseURL}/time_series_covid19_deaths_global.csv`,
    fallbackDataSourceUrl: `${covidDataRemoteBaseURL}/time_series_covid19_deaths_global.csv`,
    borderColor: deathsPalette,
    alertClass: 'alert-danger',
    badgeClass: 'badge-danger',
  },
};

const covidDateRanges = {
  all: {
    key: 'all',
    title: 'Full Archive (Jan 2020 – Mar 2023)',
    startDate: null,
    endDate: null,
  },
  withRecovered: {
    key: 'withRecovered',
    title: 'With Recovered (Jan 2020 – Aug 2021)',
    startDate: null,
    endDate: covidRecoveredEndDate,
  },
  year2020: {
    key: 'year2020',
    title: '2020 (Jan – Dec 2020)',
    startDate: '1/22/20',
    endDate: '12/31/20',
  },
  year2021: {
    key: 'year2021',
    title: '2021 (Jan – Dec 2021)',
    startDate: '1/1/21',
    endDate: '12/31/21',
  },
  year2022_2023: {
    key: 'year2022_2023',
    title: '2022–2023 (Jan 2022 – Mar 2023)',
    startDate: '1/1/22',
    endDate: null,
  },
};

const covidCountries = {
  all: {
    key: 'Global',
    title: 'Global',
    index: -1,
  }
};

const covidSorts = {
  country: {
    key: 'country',
  },
  confirmed: {
    key: 'confirmed',
    dataKey: covidDataTypes.confirmed.key,
  },
  recovered: {
    key: 'recovered',
    dataKey: covidDataTypes.recovered.key,
  },
  deaths: {
    key: 'deaths',
    dataKey: covidDataTypes.deaths.key,
  },
  lethality: {
    key: 'lethality',
  },
};

const covidSortDirections = {
  asc: {
    key: 'asc',
  },
  desc: {
    key: 'desc',
  },
};

const covidFilters = {
  selectedTypes: {
    key: 'selectedTypes',
    defaultValue: Object.keys(covidDataTypes),
  },
  groupByCountry: {
    key: 'groupByCountry',
    defaultValue: true,
  },
  selectedRegions: {
    key: 'selectedRegions',
    defaultValue: [covidCountries.all.key]
  },
  useLogScale: {
    key: 'useLogScale',
    defaultValue: false,
  },
  countrySearchQuery: {
    key: 'countrySearchQuery',
    defaultValue: '',
  },
  dataSort: {
    key: 'dataSort',
    defaultValue: covidSorts.confirmed.key,
  },
  dataSortDirection: {
    key: 'dataSortDirection',
    defaultValue: covidSortDirections.desc.key,
  },
  dateRange: {
    key: 'dateRange',
    defaultValue: covidDateRanges.all.key,
  },
};

function fetchDataSource(dataType) {
  return fetch(dataType.dataSourceUrl)
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.text();
    })
    .catch(() => fetch(dataType.fallbackDataSourceUrl).then(response => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.text();
    }));
}

function loadCovidData() {
  const defaultDataContainer = {
    labels: [],
    ticks: {},
  };
  return Promise
    .all(Object.values(covidDataTypes).map(fetchDataSource))
    .then(dataTypesTicks => {
      return dataTypesTicks.reduce(
        (dataContainer, dataTypeTicksCSV, dataTypeIndex) => {
          const dataType = Object.keys(covidDataTypes)[dataTypeIndex];
          const dataTypeTicks = Papa.parse(dataTypeTicksCSV).data;
          dataContainer.labels = dataTypeTicks.shift();
          const recoveredEndColumn = dataType === covidDataTypes.recovered.key
            ? dataContainer.labels.indexOf(covidRecoveredEndDate)
            : -1;
          dataContainer.ticks[dataType] = dataTypeTicks
            .filter(regionTicks => {
              return regionTicks.length === dataContainer.labels.length;
            })
            .map(regionTicks => {
              return regionTicks.map((regionTick, tickIndex) => {
                if (tickIndex < covidSchema.dateStartColumn) {
                  return regionTick;
                }
                if (recoveredEndColumn >= 0 && tickIndex > recoveredEndColumn) {
                  return null;
                }
                if (!regionTick) {
                  return 0;
                }
                const parsed = parseInt(regionTick, 10);
                return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
              });
            })
            .sort((regionTicksA, regionTicksB) => {
              const regionNameA = getRegionKey(regionTicksA);
              const regionNameB = getRegionKey(regionTicksB);
              if (regionNameA > regionNameB) {
                return 1;
              } else if (regionNameA < regionNameB) {
                return -1;
              }
              return 0;
            });
          return dataContainer;
        },
        defaultDataContainer
      );
    });
}

function getDateRangeBounds(covidData, dateRangeKey) {
  const defaultStart = covidSchema.dateStartColumn;
  const defaultEnd = covidData.labels.length - 1;
  const range = covidDateRanges[dateRangeKey] || covidDateRanges.all;

  let startIndex = defaultStart;
  if (range.startDate) {
    const foundStart = covidData.labels.indexOf(range.startDate);
    if (foundStart >= defaultStart) {
      startIndex = foundStart;
    }
  }

  let endIndex = defaultEnd;
  if (range.endDate) {
    const foundEnd = covidData.labels.indexOf(range.endDate);
    if (foundEnd >= startIndex) {
      endIndex = foundEnd;
    }
  }

  const foundRecoveredEnd = covidData.labels.indexOf(covidRecoveredEndDate);
  const recoveredEndIndex = foundRecoveredEnd >= defaultStart ? foundRecoveredEnd : defaultEnd;
  const hasRecoveredInRange = startIndex <= recoveredEndIndex;
  const recoveredEffectiveEndIndex = hasRecoveredInRange
    ? Math.min(endIndex, recoveredEndIndex)
    : null;
  const isRecoveredTruncated = hasRecoveredInRange && endIndex > recoveredEndIndex;

  return {
    startIndex,
    endIndex,
    recoveredEndIndex,
    recoveredEffectiveEndIndex,
    hasRecoveredInRange,
    isRecoveredTruncated,
  };
}

function getRegionKey(regionTicks) {
  if (!regionTicks || !regionTicks.length) {
    return null;
  }
  const country = regionTicks[covidSchema.countryColumn];
  const state = regionTicks[covidSchema.stateColumn];
  return state ? `${country} - ${state}` : `${country}`;
}

function getRegionIndexByKey(covidData, dataTypeKey, regionKey) {
  return covidData.ticks[dataTypeKey].findIndex(
    regionTicks => getRegionKey(regionTicks) === regionKey
  );
}

function getRegionByKey(covidData, dataTypeKey, regionKey) {
  const regionIndex = getRegionIndexByKey(covidData, dataTypeKey, regionKey);
  return covidData.ticks[dataTypeKey][regionIndex];
}

function getGlobalTicks(covidData, dataTypeKey) {
  const totalTicks = covidData.ticks[dataTypeKey][0].length;
  const globalTicks = new Array(totalTicks).fill(null);
  globalTicks[covidSchema.stateColumn] = '';
  globalTicks[covidSchema.countryColumn] = covidCountries.all.title;
  globalTicks[covidSchema.latColumn] = '';
  globalTicks[covidSchema.lonColumn] = '';
  covidData.ticks[dataTypeKey].forEach(regionTicks => {
    regionTicks.forEach((regionTick, tickIndex) => {
      if (tickIndex < covidSchema.dateStartColumn || regionTick === null) {
        return;
      }
      globalTicks[tickIndex] = (globalTicks[tickIndex] || 0) + regionTick;
    });
  });
  return globalTicks;
}

function getTargetColumnIndex(bounds, dataTypeKey) {
  if (dataTypeKey === covidDataTypes.recovered.key) {
    return bounds.recoveredEffectiveEndIndex;
  }
  return bounds.endIndex;
}

function getTotalCount(covidData, dataTypeKey, regionKeys, dateRangeKey) {
  const bounds = getDateRangeBounds(covidData, dateRangeKey);
  const targetColumnIndex = getTargetColumnIndex(bounds, dataTypeKey);
  if (targetColumnIndex === null) {
    return null;
  }
  if (regionKeys.includes(covidCountries.all.key)) {
    const globalTicks = getGlobalTicks(covidData, dataTypeKey);
    return globalTicks[targetColumnIndex];
  }
  let hasValue = false;
  const sum = regionKeys.reduce((total, regionKey) => {
    const regionTicks = getRegionByKey(covidData, dataTypeKey, regionKey);
    if (!regionTicks || regionTicks[targetColumnIndex] === null || regionTicks[targetColumnIndex] === undefined) {
      return total;
    }
    hasValue = true;
    return total + regionTicks[targetColumnIndex];
  }, 0);
  return hasValue ? sum : null;
}

function searchRegionTicks(covidData, dataTypeKey, regionKey) {
  if (!regionKey) {
    return null;
  }
  const regionsTicks = covidData.ticks[dataTypeKey];
  return regionsTicks.find((regionTicks) => getRegionKey(regionTicks) === regionKey);
}

function getCovidRegions(covidData, dateRangeKey) {
  const bounds = getDateRangeBounds(covidData, dateRangeKey);
  return covidData.ticks[covidDataTypes.confirmed.key]
    .map((regionTicks, regionIndex) => {
      const key = getRegionKey(regionTicks);
      const numbers = {};
      Object.values(covidDataTypes).forEach((covidDataType) => {
        const targetColumnIndex = getTargetColumnIndex(bounds, covidDataType.key);
        if (targetColumnIndex === null) {
          numbers[covidDataType.key] = -1;
          return;
        }
        const regionTicksOfType = covidData.ticks[covidDataType.key][regionIndex];
        const regionKeyOfType = getRegionKey(regionTicksOfType);
        let value = -1;
        if (regionTicksOfType && regionTicksOfType.length === regionTicks.length && regionKeyOfType && regionKeyOfType === key) {
          value = regionTicksOfType[targetColumnIndex];
        } else {
          const foundRegionTicks = searchRegionTicks(covidData, covidDataType.key, key);
          if (foundRegionTicks && foundRegionTicks.length === regionTicks.length) {
            value = foundRegionTicks[targetColumnIndex];
          }
        }
        numbers[covidDataType.key] = (value === null || value === undefined) ? -1 : value;
      });
      return {key, numbers};
    });
}

function getDateRangeLabels(covidData) {
  const startLabel = covidData.labels[covidSchema.dateStartColumn];
  const endLabel = covidData.labels[covidData.labels.length - 1];
  return {
    startDate: formatDateLabel(startLabel),
    endDate: formatDateLabel(endLabel),
    recoveredEndDate: formatDateLabel(covidRecoveredEndDate),
  };
}

function getLastUpdatedDate(covidData) {
  const dateLabel = covidData.labels[covidData.labels.length - 1];
  return formatDateLabel(dateLabel);
}

function parseDateLabel(dateLabel) {
  if (!dateLabel) {
    return null;
  }
  const parts = dateLabel.split('/');
  if (parts.length === 3) {
    const month = parseInt(parts[0], 10);
    const day = parseInt(parts[1], 10);
    let year = parseInt(parts[2], 10);
    if (year < 100) {
      year += 2000;
    }
    return new Date(year, month - 1, day);
  }
  return new Date(dateLabel);
}

function formatDateLabel(dateLabel) {
  const date = parseDateLabel(dateLabel);
  if (!date) {
    return '';
  }
  const options = {month: 'short', day: '2-digit', year: 'numeric'};
  return date.toLocaleDateString('en-US', options);
}

function formatShortDateLabel(dateLabel) {
  const date = parseDateLabel(dateLabel);
  if (!date) {
    return '';
  }
  const monthDay = date.toLocaleDateString('en-US', {month: 'short', day: '2-digit'});
  const shortYear = String(date.getFullYear()).slice(-2);
  return `${monthDay} '${shortYear}`;
}

function groupCovidDataByCountries(covidData) {
  const covidDataByCountries = {
    labels: [],
    ticks: {},
  };
  covidDataByCountries.labels = [...covidData.labels];
  Object.values(covidDataTypes).forEach((covidDataType) => {
    covidDataByCountries.ticks[covidDataType.key] = Object.values(covidData.ticks[covidDataType.key]
      .reduce((countriesTicksMap, regionTicks) => {
        const countryName = regionTicks[covidSchema.countryColumn];
        if (!countriesTicksMap[countryName]) {
          countriesTicksMap[countryName] = [...regionTicks];
          countriesTicksMap[countryName][covidSchema.stateColumn] = '';
          return countriesTicksMap;
        }
        for (let columnIndex = covidSchema.dateStartColumn; columnIndex < regionTicks.length; columnIndex += 1) {
          const currentVal = countriesTicksMap[countryName][columnIndex];
          const nextVal = regionTicks[columnIndex];
          if (currentVal === null || nextVal === null) {
            countriesTicksMap[countryName][columnIndex] = currentVal === null ? nextVal : currentVal;
          } else {
            countriesTicksMap[countryName][columnIndex] = currentVal + nextVal;
          }
        }
        return countriesTicksMap;
      }, {}));
  });
  return covidDataByCountries;
}

function filterToUrl(filterKey, filterValue) {
  try {
    const url = new URL(document.location);
    url.searchParams.set(filterKey, JSON.stringify(filterValue));
    history.pushState(null, null, url.href);
  } catch (e) {
    console.error('Cannot send filters to URL');
  }
}

function filtersFromUrl() {
  const filtersInUrl = {};
  try {
    const url = new URL(document.location);
    Object.values(covidFilters).forEach((covidFilter) => {
      if (url.searchParams.has(covidFilter.key)) {
        filtersInUrl[covidFilter.key] = JSON.parse(
          url.searchParams.get(covidFilter.key)
        );
      }
    });
  } catch (e) {
    console.error('Cannot fetch filters from URL');
  }
  return filtersInUrl;
}

function deleteFiltersFromUrl() {
  try {
    const url = new URL(document.location);
    Object.values(covidFilters).forEach((covidFilter) => {
      url.searchParams.delete(covidFilter.key);
    });
    history.pushState(null, null, url.href);
  } catch (e) {
    console.error('Cannot delete filters from URL');
  }
}

function calculateLethality(confirmedNumber, deathsNumber) {
  if (confirmedNumber === 0) {
    return 0;
  }
  const lethality = deathsNumber / confirmedNumber;
  if (lethality < 0) {
    return 0;
  }
  return Math.floor(1000 * lethality) / 10;
}
