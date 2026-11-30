export function process_coordinate(coordinate: { x: number, y: number }): [number, number] {
    return [coordinate.x, -coordinate.y];
}

export function process_coordinates(coordinate: { x: number, y: number }[]): [number, number][] {
    return coordinate.map(coordinate => process_coordinate(coordinate));
}
