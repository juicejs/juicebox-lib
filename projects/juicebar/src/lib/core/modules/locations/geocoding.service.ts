import {HttpBackend, HttpClient} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {LocationCoordinates} from './locations.types';

/** Esri's free address search, the one the old juicebox used (leaflet-geosearch's EsriProvider); it needs no key */
const ESRI_FIND = 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/find';

interface EsriFindResponse {
  locations?: Array<{feature?: {geometry?: {x: number; y: number}}}>;
}

/** Coordinates of an address, for the location's `attributes.coordinates` */
@Injectable({providedIn: 'root'})
export class GeocodingService {
  /** Past the app's interceptors: the address goes to Esri without the app's headers */
  private readonly http = new HttpClient(inject(HttpBackend));

  /** The first match for "country, city, street", or null when there is none or the search fails */
  async coordinatesOf(street: string, city: string, country: string): Promise<LocationCoordinates | null> {
    try {
      return await this.findCoordinates(street, city, country);
    } catch {
      return null;
    }
  }

  /**
   * The first match for "country, city, street", or null when there is none; a failed search throws, for a screen that
   * keeps the coordinates it has when the search fails (as the old billboard Details did)
   */
  async findCoordinates(street: string, city: string, country: string): Promise<LocationCoordinates | null> {
    if (!street || !city || !country) return null;
    const response = await firstValueFrom(this.http.get<EsriFindResponse>(ESRI_FIND, {
      params: {text: `${country}, ${city}, ${street}`, f: 'json'},
    }));
    // Esri answers some failures with an `error` body and no `locations`: a failed search, not "nothing found"
    if (!Array.isArray(response?.locations)) throw new Error('The address search failed');
    const point = response.locations[0]?.feature?.geometry;
    return point ? {latitude: Number(point.y), longitude: Number(point.x)} : null;
  }
}
