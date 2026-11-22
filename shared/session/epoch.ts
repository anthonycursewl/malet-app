/**
 * Época de sesión: cualquier respuesta async debe comparar la época capturada
 * al iniciar la petición con la actual antes de escribir estado.
 */
let epoch = 0;

export const sessionEpoch = {
    current: (): number => epoch,
    bump: (): void => {
        epoch += 1;
    },
};
