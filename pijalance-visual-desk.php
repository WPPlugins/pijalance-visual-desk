<?php
/**
 * Plugin Name: PIJAlance Visual Desk
 * Description: Create newsroom graphics and story videos from the WordPress dashboard.
 * Version: 1.4.4
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: PIJAlance Magazine
 * Author URI: https://pijalance.com/
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html
 * Text Domain: pijalance-visual-desk
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

require_once __DIR__ . '/stories.php';

function pijalance_studio_render_admin_page() {
    if ( ! current_user_can( 'upload_files' ) ) {
        wp_die( esc_html__( 'You do not have permission to use PIJAlance Visual Desk.', 'pijalance-visual-desk' ) );
    }

    $editor_url = plugins_url( 'studio/editor.html', __FILE__ ) . '#' . http_build_query( array(
        'wpAjax' => admin_url( 'admin-ajax.php' ),
        'wpNonce' => wp_create_nonce( 'pijalance_studio_stories' ),
    ), '', '&', PHP_QUERY_RFC3986 );
    $guide_url = plugins_url( 'studio/guide.html', __FILE__ );
    ?>
    <div class="wrap">
        <h1><?php esc_html_e( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ); ?></h1>
        <p>
            <a href="<?php echo esc_url( $editor_url ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Open full-screen editor', 'pijalance-visual-desk' ); ?></a>
            ·
            <a href="<?php echo esc_url( $guide_url ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Read the editor guide', 'pijalance-visual-desk' ); ?></a>
        </p>
        <iframe src="<?php echo esc_url( $editor_url ); ?>"
            title="<?php esc_attr_e( 'PIJAlance Visual Desk editor', 'pijalance-visual-desk' ); ?>"
            style="width:100%;height:calc(100vh - 145px);min-height:560px;border:0"></iframe>
    </div>
    <?php
}

function pijalance_studio_add_admin_menu() {
    add_media_page(
        __( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ),
        __( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ),
        'upload_files',
        'pijalance-visual-desk',
        'pijalance_studio_render_admin_page'
    );
}
add_action( 'admin_menu', 'pijalance_studio_add_admin_menu' );
