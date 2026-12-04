import java.nio.charset.StandardCharsets;
import org.keycloak.models.utils.TimeBasedOTP;

class KeycloakTotpFixture {
    public static void main(String[] args) throws Exception {
        byte[] secret = System.in.readAllBytes();
        System.out.print(new TimeBasedOTP().generateTOTP(new String(secret, StandardCharsets.UTF_8)));
    }
}
